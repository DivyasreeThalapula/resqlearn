import { serializeGovernance } from "../review/review.service.js";
import { DEFAULT_LANGUAGE } from "../../config/languages.js";
import { canManageModule } from "./learning.access.js";

const idOrNull = (value) => (value ? String(value._id ?? value) : null);

/** Public module fields, plus `canManage` so the UI knows which buttons to show. */
export const toPublicModule = (module, user, { lessonCount } = {}) => ({
  id: String(module._id),
  title: module.title,
  description: module.description,
  category: module.category,
  difficulty: module.difficulty,
  language: module.language ?? DEFAULT_LANGUAGE,
  estimatedDuration: module.estimatedDuration,
  thumbnailUrl: module.thumbnailUrl ?? null,
  learningObjectives: [...(module.learningObjectives ?? [])],
  scope: module.scope,
  institution: idOrNull(module.institution),
  status: module.status,
  publishedAt: module.publishedAt ?? null,
  createdAt: module.createdAt,
  updatedAt: module.updatedAt,
  ...(lessonCount !== undefined && { lessonCount }),
  canManage: canManageModule(user, module),
  ...serializeGovernance(module, user),
});

const lessonSummary = (lesson) => ({
  id: String(lesson._id),
  module: String(lesson.module),
  title: lesson.title,
  description: lesson.description ?? null,
  contentType: lesson.contentType,
  order: lesson.order,
  estimatedDuration: lesson.estimatedDuration,
});

/** Lesson lists send summaries; opening a lesson sends the full content. */
export const toLessonSummary = lessonSummary;

export const toPublicLesson = (lesson) => ({
  ...lessonSummary(lesson),
  content: lesson.content ?? null,
  imageUrl: lesson.imageUrl ?? null,
  videoUrl: lesson.videoUrl ?? null,
  createdAt: lesson.createdAt,
  updatedAt: lesson.updatedAt,
});
