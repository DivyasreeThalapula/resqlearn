import Lesson from "../learning/lesson.model.js";
import ApiError from "../../utils/ApiError.js";
import { issueCertificateIfEligible } from "../certificates/certificate.service.js";
import { calculateProgress } from "./progress.calc.js";
import LearningProgress from "./progress.model.js";

const moduleLessonIds = (moduleId) => Lesson.find({ module: moduleId }).distinct("_id");

const assertLessonInModule = async (module, lessonId) => {
  if (!(await Lesson.exists({ _id: lessonId, module: module._id }))) throw ApiError.notFound("Lesson not found");
};

const toPublicProgress = (moduleId, record, calc) => ({
  module: String(moduleId),
  completedLessons: calc.completedLessons,
  completedCount: calc.completedCount,
  totalLessons: calc.totalLessons,
  completionPercentage: calc.completionPercentage,
  lastAccessedLesson: record?.lastAccessedLesson ? String(record.lastAccessedLesson) : null,
  startedAt: record?.startedAt ?? null,
  lastAccessedAt: record?.lastAccessedAt ?? null,
  completedAt: calc.isComplete ? (record?.completedAt ?? null) : null,
});

/**
 * Creates the user's record for this module if needed and applies `update`,
 * atomically. The unique (user, module) index prevents duplicates; if two
 * requests race to create it, the loser simply retries as an update.
 */
const upsertProgress = async (user, module, update) => {
  const filter = { user: user._id, module: module._id };
  const now = new Date();
  const fullUpdate = {
    ...update,
    $set: { ...update.$set, lastAccessedAt: now },
    $setOnInsert: { startedAt: now, institution: user.institution ?? null },
  };
  const options = { upsert: true, returnDocument: "after", runValidators: true };
  try {
    return await LearningProgress.findOneAndUpdate(filter, fullUpdate, options);
  } catch (error) {
    if (error?.code !== 11000) throw error;
    return LearningProgress.findOneAndUpdate(filter, fullUpdate, options);
  }
};

/** The logged-in user's progress in a module (zeros if they haven't started). */
export const getModuleProgress = async (user, module) => {
  const [record, lessonIds] = await Promise.all([
    LearningProgress.findOne({ user: user._id, module: module._id }),
    moduleLessonIds(module._id),
  ]);
  return toPublicProgress(module._id, record, calculateProgress(record?.completedLessons ?? [], lessonIds));
};

/** Recomputes the stored percentage after a change, and issues a certificate when complete. */
const finishCompletionChange = async (user, module, record) => {
  const calc = calculateProgress(record.completedLessons, await moduleLessonIds(module._id));
  record.completedLessons = calc.completedLessons;
  record.completionPercentage = calc.completionPercentage;
  record.completedAt = calc.isComplete ? (record.completedAt ?? new Date()) : null;
  await record.save();

  if (calc.isComplete) {
    await issueCertificateIfEligible(user._id, module._id, user.institution ?? null);
  }
  return toPublicProgress(module._id, record, calc);
};

const completionUpdate = (lessonId, completed) =>
  completed ? { $addToSet: { completedLessons: lessonId } } : { $pull: { completedLessons: lessonId } };

/** Marks a lesson as completed (or not) for the logged-in user and recalculates. */
export const setLessonCompletion = async (user, module, lessonId, completed) => {
  await assertLessonInModule(module, lessonId);

  const record = await upsertProgress(user, module, {
    $set: { lastAccessedLesson: lessonId, [`lessonUpdatedAt.${lessonId}`]: new Date() },
    ...completionUpdate(lessonId, completed),
  });

  return finishCompletionChange(user, module, record);
};

/** How far in the future a device clock may be before its times are treated as "now". */
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

/**
 * Applies lesson completions made offline (issue #15). Each change carries
 * the time it happened on the device. It is applied only if it is newer than
 * the last change to that lesson (newest wins), atomically per lesson, so:
 *  - a change sent twice (retry, two tabs) is applied once ("duplicate");
 *  - an older change never overwrites a newer one from another device ("stale");
 *  - a lesson or module the learner can no longer see is skipped ("rejected").
 * Returns one result per change, in order, and the updated progress per module.
 * `findModule(id)` returns a module this learner may see, or null.
 */
export const syncLessonChanges = async (user, changes, findModule, now = new Date()) => {
  const results = [];
  const touched = new Map(); // moduleId → { module, record }

  for (const change of changes) {
    const { id, moduleId, lessonId, action } = change;
    const module = await findModule(moduleId);
    if (!module || !(await Lesson.exists({ _id: lessonId, module: module._id }))) {
      results.push({ id, status: "rejected", reason: "not_available" });
      continue;
    }
    // A device clock ahead of the server can't make a change "win" forever.
    const occurredAt = new Date(Math.min(new Date(change.occurredAt).getTime(), now.getTime() + MAX_CLOCK_SKEW_MS));
    const key = `lessonUpdatedAt.${lessonId}`;

    // Make sure the record exists, then apply the change only if it is newer.
    await upsertProgress(user, module, {});
    const record = await LearningProgress.findOneAndUpdate(
      { user: user._id, module: module._id, $or: [{ [key]: { $exists: false } }, { [key]: { $lt: occurredAt } }] },
      { $set: { [key]: occurredAt, lastAccessedLesson: lessonId }, ...completionUpdate(lessonId, action === "complete") },
      { returnDocument: "after" }
    );

    if (!record) {
      const current = await LearningProgress.findOne({ user: user._id, module: module._id }).select("lessonUpdatedAt").lean();
      const at = current?.lessonUpdatedAt?.[lessonId] ?? current?.lessonUpdatedAt?.get?.(lessonId);
      results.push({ id, status: at && new Date(at).getTime() === occurredAt.getTime() ? "duplicate" : "stale" });
      continue;
    }
    touched.set(String(module._id), { module, record });
    results.push({ id, status: "applied" });
  }

  const progress = [];
  for (const { module, record } of touched.values()) progress.push(await finishCompletionChange(user, module, record));
  return { results, progress };
};

/** Remembers the lesson the user opened last ("continue where you left off"). */
export const setLastLesson = async (user, module, lessonId) => {
  await assertLessonInModule(module, lessonId);
  const record = await upsertProgress(user, module, { $set: { lastAccessedLesson: lessonId } });
  const calc = calculateProgress(record.completedLessons, await moduleLessonIds(module._id));
  return toPublicProgress(module._id, record, calc);
};

/** All of the user's progress records, for modules they can still see. */
export const listMyProgress = async (user, visibleModuleIds) => {
  const records = await LearningProgress.find({ user: user._id, module: { $in: visibleModuleIds } })
    .sort({ lastAccessedAt: -1 })
    .limit(200)
    .lean();
  return records.map((record) => ({
    module: String(record.module),
    completionPercentage: record.completionPercentage,
    completedCount: record.completedLessons.length,
    lastAccessedLesson: record.lastAccessedLesson ? String(record.lastAccessedLesson) : null,
    lastAccessedAt: record.lastAccessedAt,
    completedAt: record.completedAt,
  }));
};

/**
 * After lessons are added or removed, brings every learner's stored progress
 * for the module up to date in one database update (drops completions of
 * deleted lessons, recomputes the percentage with the same round-down rule).
 */
export const recalculateModuleProgress = async (moduleId) => {
  const lessonIds = await moduleLessonIds(moduleId);
  const total = lessonIds.length;
  const completedCount = { $size: "$completedLessons" };

  await LearningProgress.updateMany({ module: moduleId }, [
    { $set: { completedLessons: { $setIntersection: ["$completedLessons", lessonIds] } } },
    {
      $set: {
        completionPercentage:
          total === 0 ? 0 : { $floor: { $divide: [{ $multiply: [completedCount, 100] }, total] } },
      },
    },
    {
      $set: {
        completedAt:
          total === 0
            ? null
            : { $cond: [{ $eq: [completedCount, total] }, { $ifNull: ["$completedAt", "$$NOW"] }, null] },
      },
    },
  ], { updatePipeline: true }); // Mongoose 9 requires opting in to update pipelines per query
};

export const deleteModuleProgress = (moduleId) => LearningProgress.deleteMany({ module: moduleId });
