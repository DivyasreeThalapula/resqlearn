import { toLessonSummary, toPublicLesson, toPublicModule } from "./learning.serializer.js";
import {
  countLessons,
  createModule,
  deleteModule,
  listModules,
  setModuleStatus,
  updateModule,
} from "./learningModule.service.js";
import { createLesson, deleteLesson, findLesson, listLessons, reorderLessons, updateLesson } from "./lesson.service.js";
import { getModuleProgress } from "../progress/progress.service.js";

// ----- Modules -----

export const list = async (req, res) => {
  const { items, pagination } = await listModules(req.user, req.validated.query);
  const counts = await countLessons(items.map((m) => m._id));
  res.status(200).json({
    success: true,
    modules: items.map((m) => toPublicModule(m, req.user, { lessonCount: counts[String(m._id)] ?? 0 })),
    pagination,
  });
};

export const create = async (req, res) => {
  const module = await createModule(req.user, req.body);
  res.status(201).json({ success: true, message: "Module created as a draft", module: toPublicModule(module, req.user, { lessonCount: 0 }) });
};

export const getOne = async (req, res) => {
  const counts = await countLessons([req.module._id]);
  res.status(200).json({
    success: true,
    module: toPublicModule(req.module, req.user, { lessonCount: counts[String(req.module._id)] ?? 0 }),
  });
};

export const update = async (req, res) => {
  const module = await updateModule(req.module, req.body, req.user);
  res.status(200).json({ success: true, message: "Module updated", module: toPublicModule(module, req.user) });
};

export const setStatus = async (req, res) => {
  const module = await setModuleStatus(req.module, req.body.status, req.user);
  res.status(200).json({
    success: true,
    message: module.status === "published" ? "Module published" : "Module moved back to draft",
    module: toPublicModule(module, req.user),
  });
};

export const remove = async (req, res) => {
  await deleteModule(req.module);
  res.status(200).json({ success: true, message: "Module deleted" });
};

// ----- Lessons -----

export const lessons = async (req, res) => {
  res.status(200).json({ success: true, lessons: (await listLessons(req.module._id)).map(toLessonSummary) });
};

export const addLesson = async (req, res) => {
  const lesson = await createLesson(req.module, req.body, req.user);
  res.status(201).json({ success: true, message: "Lesson added", lesson: toPublicLesson(lesson) });
};

export const getLesson = async (req, res) => {
  const lesson = await findLesson(req.module._id, req.validated.params.lessonId);
  res.status(200).json({ success: true, lesson: toPublicLesson(lesson) });
};

export const editLesson = async (req, res) => {
  const lesson = await findLesson(req.module._id, req.validated.params.lessonId);
  const updated = await updateLesson(req.module, lesson, req.body, req.user);
  res.status(200).json({ success: true, message: "Lesson updated", lesson: toPublicLesson(updated) });
};

export const removeLesson = async (req, res) => {
  const lesson = await findLesson(req.module._id, req.validated.params.lessonId);
  await deleteLesson(req.module, lesson, req.user);
  res.status(200).json({ success: true, message: "Lesson deleted" });
};

export const reorder = async (req, res) => {
  const ordered = await reorderLessons(req.module, req.body.lessonIds, req.user);
  res.status(200).json({ success: true, message: "Lesson order saved", lessons: ordered.map(toLessonSummary) });
};

/**
 * Everything a learner needs to read a module offline, in one response:
 * the module, every lesson with its text, and their progress. Images and
 * videos stay links (they load only when online), which keeps the download
 * small. Never cached by the browser or shared caches; the web app stores it
 * per signed-in user (issue #15).
 */
export const offlineBundle = async (req, res) => {
  const [lessons, progress] = await Promise.all([listLessons(req.module._id), getModuleProgress(req.user, req.module)]);
  res.status(200).json({
    success: true,
    bundle: {
      module: toPublicModule(req.module, req.user, { lessonCount: lessons.length }),
      lessons: lessons.map(toPublicLesson),
      progress,
      savedAt: new Date().toISOString(),
    },
  });
};
