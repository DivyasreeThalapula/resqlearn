import ApiError from "../../utils/ApiError.js";
import { recalculateModuleProgress } from "../progress/progress.service.js";
import { ENTITY_TYPES } from "../review/review.constants.js";
import { applyContentEdit, assertNotInReview } from "../review/review.service.js";
import { LIMITS, lessonContentIssues, MODULE_STATUSES } from "./learning.constants.js";
import Lesson from "./lesson.model.js";
import { isCompleteOrdering, nextOrder, orderUpdates } from "./lesson.ordering.js";

const byOrder = { order: 1, createdAt: 1 };

export const listLessons = (moduleId) => Lesson.find({ module: moduleId }).sort(byOrder);

export const findLesson = async (moduleId, lessonId) => {
  const lesson = await Lesson.findOne({ _id: lessonId, module: moduleId });
  if (!lesson) throw ApiError.notFound("Lesson not found");
  return lesson;
};

const touchModule = (module, user, summary) => applyContentEdit(ENTITY_TYPES.MODULE, module, user, summary);

/** Adds a lesson at the end of the module. `module` and `order` are set here, never by the client. */
export const createLesson = async (module, data, user) => {
  assertNotInReview(module, "module");
  const count = await Lesson.countDocuments({ module: module._id });
  if (count >= LIMITS.lessonsPerModuleMax) {
    throw ApiError.conflict(`A module can have at most ${LIMITS.lessonsPerModuleMax} lessons`);
  }
  const last = await Lesson.findOne({ module: module._id }).sort({ order: -1 }).select("order").lean();
  const lesson = await Lesson.create({ ...data, module: module._id, order: nextOrder(last?.order) });
  await Promise.all([touchModule(module, user, `Added lesson "${lesson.title}"`), recalculateModuleProgress(module._id)]);
  return lesson;
};

/** Applies changes, re-checking that the content still matches the (possibly new) content type. */
export const updateLesson = async (module, lesson, changes, user) => {
  assertNotInReview(module, "module");
  const merged = { ...lesson.toObject(), ...changes };
  const issues = lessonContentIssues(merged);
  if (issues.length > 0) throw ApiError.badRequest("Validation failed", issues);

  lesson.set(changes);
  await lesson.save();
  await touchModule(module, user, `Updated lesson "${lesson.title}"`);
  return lesson;
};

/** Deletes a lesson and closes the gap in the order (1, 2, 3, ...). */
export const deleteLesson = async (module, lesson, user) => {
  assertNotInReview(module, "module");
  const count = await Lesson.countDocuments({ module: module._id });
  if (module.status === MODULE_STATUSES.PUBLISHED && count <= 1) {
    throw ApiError.conflict("A published module needs at least one lesson. Move it back to draft first.");
  }
  await Lesson.deleteOne({ _id: lesson._id });

  const remaining = await Lesson.find({ module: module._id }).sort(byOrder).select("_id");
  await renumber(module._id, remaining.map((l) => l._id));
  await Promise.all([touchModule(module, user, `Deleted lesson "${lesson.title}"`), recalculateModuleProgress(module._id)]);
};

const renumber = (moduleId, ids) => {
  if (ids.length === 0) return null;
  return Lesson.bulkWrite(
    orderUpdates(ids).map(({ id, order }) => ({
      updateOne: { filter: { _id: id, module: moduleId }, update: { $set: { order } } },
    }))
  );
};

/** Sets the lesson order from a full list of the module's lesson IDs. */
export const reorderLessons = async (module, lessonIds, user) => {
  assertNotInReview(module, "module");
  const current = await Lesson.find({ module: module._id }).distinct("_id");
  if (!isCompleteOrdering(current, lessonIds)) {
    throw ApiError.badRequest("lessonIds must list every lesson of this module exactly once");
  }
  await renumber(module._id, lessonIds);
  await touchModule(module, user, "Reordered lessons");
  return listLessons(module._id);
};
