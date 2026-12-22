import { visibleModuleIds } from "../learning/learningModule.service.js";
import LearningModule from "../learning/learningModule.model.js";
import { moduleVisibilityFilter } from "../learning/learning.access.js";
import { getModuleProgress, listMyProgress, setLastLesson, setLessonCompletion, syncLessonChanges } from "./progress.service.js";

/*
 * Progress always belongs to req.user (the logged-in account). No route
 * accepts a user ID, so nobody can read or change someone else's progress.
 */

export const getProgress = async (req, res) => {
  res.status(200).json({ success: true, progress: await getModuleProgress(req.user, req.module) });
};

export const completeLesson = async (req, res) => {
  const progress = await setLessonCompletion(req.user, req.module, req.validated.params.lessonId, true);
  res.status(200).json({ success: true, message: "Lesson marked as completed", progress });
};

export const uncompleteLesson = async (req, res) => {
  const progress = await setLessonCompletion(req.user, req.module, req.validated.params.lessonId, false);
  res.status(200).json({ success: true, message: "Lesson marked as not completed", progress });
};

export const updateLastLesson = async (req, res) => {
  res.status(200).json({ success: true, progress: await setLastLesson(req.user, req.module, req.body.lessonId) });
};

export const myProgress = async (req, res) => {
  const progress = await listMyProgress(req.user, await visibleModuleIds(req.user));
  res.status(200).json({ success: true, progress });
};

/** Lesson completions made offline, sent when the device is back online (issue #15). */
export const syncProgress = async (req, res) => {
  const visible = new Map();
  const findModule = async (id) => {
    if (!visible.has(id)) {
      visible.set(id, await LearningModule.findOne({ $and: [{ _id: id }, moduleVisibilityFilter(req.user)] }));
    }
    return visible.get(id);
  };
  const { results, progress } = await syncLessonChanges(req.user, req.body.changes, findModule);
  res.status(200).json({ success: true, results, progress });
};
