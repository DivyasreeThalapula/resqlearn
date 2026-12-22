import { z } from "zod";
import { isSafeImageUrl, isSafeVideoUrl } from "../../utils/mediaUrls.js";
import { objectIdSchema, paginationQuerySchema, searchField } from "../../utils/queryParams.js";
import { atLeastOneField, clearable, collapseSpaces, languageField } from "../../utils/schemaHelpers.js";
import { sourceReferencesField } from "../review/review.schemas.js";
import { PROTECTED_GOVERNANCE_FIELDS } from "../review/review.service.js";
import { CATEGORIES, CONTENT_TYPES, DIFFICULTIES, LIMITS, lessonContentIssues, SCOPES } from "./learning.constants.js";

// "Industrial accident", "industrial-accident" and "INDUSTRIAL_ACCIDENT" all become "industrial_accident".
const normalisedEnum = (values, message) =>
  z
    .string({ error: message })
    .trim()
    .toLowerCase()
    .transform((value) => value.replace(/[\s-]+/g, "_"))
    .pipe(z.enum(values, { error: message }));

const title = z
  .string({ error: "Title is required" })
  .trim()
  .min(LIMITS.titleMin, `Title must be at least ${LIMITS.titleMin} characters`)
  .max(LIMITS.titleMax, `Title must be at most ${LIMITS.titleMax} characters`)
  .transform(collapseSpaces);

const minutes = (max, label) =>
  z
    .number({ error: `${label} must be a number of minutes` })
    .int(`${label} must be a whole number of minutes`)
    .min(1, `${label} must be at least 1 minute`)
    .max(max, `${label} must be at most ${max} minutes`);

const imageUrl = z.string().trim().refine(isSafeImageUrl, "Use an https:// image link from a public website");
const videoUrl = z
  .string()
  .trim()
  .refine(isSafeVideoUrl, "Use a YouTube or Vimeo link, or an https:// .mp4, .webm or .ogg file");

export const category = normalisedEnum(CATEGORIES, "Choose a valid disaster category");
export const difficulty = normalisedEnum(DIFFICULTIES, "Difficulty must be beginner, intermediate or advanced");

const objectives = z
  .array(
    z
      .string()
      .trim()
      .min(LIMITS.objectiveMin, `Each objective must be at least ${LIMITS.objectiveMin} characters`)
      .max(LIMITS.objectiveMax, `Each objective must be at most ${LIMITS.objectiveMax} characters`)
      .transform(collapseSpaces),
    { error: "Learning objectives must be a list of text" }
  )
  .max(LIMITS.objectivesMax, `Add at most ${LIMITS.objectivesMax} learning objectives`)
  // Drop repeats ("Know exits" and "know exits" count once).
  .transform((list) => list.filter((item, i) => list.findIndex((other) => other.toLowerCase() === item.toLowerCase()) === i));

const moduleFields = {
  title,
  description: z
    .string({ error: "Description is required" })
    .trim()
    .min(LIMITS.moduleDescriptionMin, `Description must be at least ${LIMITS.moduleDescriptionMin} characters`)
    .max(LIMITS.moduleDescriptionMax, `Description must be at most ${LIMITS.moduleDescriptionMax} characters`),
  category,
  difficulty,
  estimatedDuration: minutes(LIMITS.moduleDurationMax, "Estimated duration"),
  thumbnailUrl: clearable(imageUrl),
  learningObjectives: objectives.optional(),
  sourceReferences: sourceReferencesField.optional(),
  language: languageField.optional(),
};

/** Institution admins: the module always belongs to their own institution (set by the server). */
export const createModuleSchema = z.object(moduleFields).strict();

/** Super admins choose the audience: global, or one institution. */
export const superAdminCreateModuleSchema = z
  .object({
    ...moduleFields,
    scope: z.enum(Object.values(SCOPES), { error: "Scope must be global or institution" }),
    institution: objectIdSchema.nullish(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.scope === SCOPES.INSTITUTION && !data.institution) {
      ctx.addIssue({ code: "custom", path: ["institution"], message: "Choose the institution this module belongs to" });
    }
    if (data.scope === SCOPES.GLOBAL && data.institution) {
      ctx.addIssue({ code: "custom", path: ["institution"], message: "Global modules cannot belong to an institution" });
    }
  });

/** Fields decided by the server; sending them gets a clear 403 instead of being silently ignored. */
export const PROTECTED_MODULE_FIELDS = Object.freeze([
  "scope",
  "institution",
  "status",
  "publishedAt",
  "createdBy",
  "updatedBy",
  ...PROTECTED_GOVERNANCE_FIELDS,
]);

export const updateModuleSchema = z
  .object({
    title: moduleFields.title.optional(),
    description: moduleFields.description.optional(),
    category: category.optional(),
    difficulty: difficulty.optional(),
    estimatedDuration: moduleFields.estimatedDuration.optional(),
    thumbnailUrl: moduleFields.thumbnailUrl,
    learningObjectives: objectives.optional(),
    sourceReferences: sourceReferencesField.optional(),
    language: languageField.optional(),
  })
  .strict()
  .refine(...atLeastOneField);

export const moduleStatusSchema = z
  .object({ status: z.enum(["draft", "published"], { error: "Status must be draft or published" }) })
  .strict();

export const listModulesQuerySchema = paginationQuerySchema
  .extend({
    limit: z.coerce.number().int().min(1).max(50).default(12),
    search: searchField,
    category: category.optional(),
    difficulty: difficulty.optional(),
    scope: z.enum(Object.values(SCOPES), { error: "Scope must be global or institution" }).optional(),
    status: z.enum(["draft", "in_review", "published", "all"], { error: "Status must be draft, in_review, published or all" }).default("all"),
    institution: objectIdSchema.optional(),
    language: languageField.optional(),
  })
  .strict();

// ----- Lessons -----

const lessonFields = {
  title,
  description: clearable(
    z.string().trim().max(LIMITS.lessonDescriptionMax, `Description must be at most ${LIMITS.lessonDescriptionMax} characters`)
  ),
  contentType: normalisedEnum(CONTENT_TYPES, "Content type must be text, image, video or mixed"),
  content: clearable(
    z.string().trim().max(LIMITS.lessonContentMax, `Lesson text must be at most ${LIMITS.lessonContentMax} characters`)
  ),
  imageUrl: clearable(imageUrl),
  videoUrl: clearable(videoUrl),
  estimatedDuration: minutes(LIMITS.lessonDurationMax, "Estimated duration"),
};

const addContentIssues = (data, ctx) => {
  for (const { field, message } of lessonContentIssues(data)) {
    ctx.addIssue({ code: "custom", path: [field], message });
  }
};

/** `module` and `order` are never accepted: the module comes from the URL, the order is set by the server. */
export const createLessonSchema = z.object(lessonFields).strict().superRefine(addContentIssues);

export const updateLessonSchema = z
  .object(Object.fromEntries(Object.entries(lessonFields).map(([key, schema]) => [key, schema.optional()])))
  .strict()
  .refine(...atLeastOneField);

export const reorderLessonsSchema = z
  .object({
    lessonIds: z
      .array(objectIdSchema, { error: "lessonIds must be a list of lesson IDs" })
      .min(1, "lessonIds must not be empty")
      .max(LIMITS.lessonsPerModuleMax)
      .refine((ids) => new Set(ids).size === ids.length, "Each lesson can appear only once"),
  })
  .strict();

export const moduleParamsSchema = z.object({ id: objectIdSchema });
export const lessonParamsSchema = z.object({ id: objectIdSchema, lessonId: objectIdSchema });

export const lastLessonSchema = z.object({ lessonId: objectIdSchema }).strict();
