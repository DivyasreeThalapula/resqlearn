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

/** Marks a lesson as completed (or not) for the logged-in user and recalculates. */
export const setLessonCompletion = async (user, module, lessonId, completed) => {
  await assertLessonInModule(module, lessonId);

  const record = await upsertProgress(user, module, {
    $set: { lastAccessedLesson: lessonId },
    ...(completed ? { $addToSet: { completedLessons: lessonId } } : { $pull: { completedLessons: lessonId } }),
  });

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
