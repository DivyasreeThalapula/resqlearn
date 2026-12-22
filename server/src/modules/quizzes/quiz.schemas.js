import { z } from "zod";
import { objectIdSchema, paginationQuerySchema, searchField } from "../../utils/queryParams.js";
import { atLeastOneField, clearable, collapseSpaces, languageField } from "../../utils/schemaHelpers.js";
import { SCOPES } from "../learning/learning.constants.js";
import { sourceReferencesField } from "../review/review.schemas.js";
import { PROTECTED_GOVERNANCE_FIELDS } from "../review/review.service.js";
import { OPTION_COUNT, QUIZ_LIMITS } from "./quiz.constants.js";

const L = QUIZ_LIMITS;

const title = z
  .string({ error: "Title is required" })
  .trim()
  .min(L.titleMin, `Title must be at least ${L.titleMin} characters`)
  .max(L.titleMax, `Title must be at most ${L.titleMax} characters`)
  .transform(collapseSpaces);

const description = clearable(
  z.string().trim().max(L.descriptionMax, `Description must be at most ${L.descriptionMax} characters`)
);

const wholeNumber = (label, min, max) =>
  z
    .number({ error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max}`);

const timeLimitMinutes = wholeNumber("Time limit (minutes)", 1, L.timeLimitMax).nullable(); // null = no limit
const passingScore = wholeNumber("Passing score (%)", 1, 100);
const maxAttempts = wholeNumber("Maximum attempts", 1, L.maxAttemptsMax);

/**
 * Ownership is never accepted: the quiz copies scope and institution from its
 * learning module. Totals and status are always computed by the server.
 */
export const PROTECTED_QUIZ_FIELDS = Object.freeze([
  "scope",
  "institution",
  "status",
  "publishedAt",
  "totalMarks",
  "questionCount",
  "createdBy",
  "updatedBy",
  ...PROTECTED_GOVERNANCE_FIELDS,
]);

export const createQuizSchema = z
  .object({
    learningModule: objectIdSchema,
    title,
    description,
    timeLimitMinutes: timeLimitMinutes.optional(),
    passingScore: passingScore.optional(),
    maxAttempts: maxAttempts.optional(),
    sourceReferences: sourceReferencesField.optional(),
    language: languageField.optional(),
  })
  .strict();

/** Moving a quiz to another module isn't supported (it would change its owner). */
export const updateQuizSchema = z
  .object({
    title: title.optional(),
    description,
    timeLimitMinutes: timeLimitMinutes.optional(),
    passingScore: passingScore.optional(),
    maxAttempts: maxAttempts.optional(),
    sourceReferences: sourceReferencesField.optional(),
    language: languageField.optional(),
  })
  .strict()
  .refine(...atLeastOneField);

/** Changing these after learners have attempted the quiz would make results unfair. */
export const LOCKABLE_SETTINGS = Object.freeze(["timeLimitMinutes", "passingScore", "maxAttempts"]);

export const quizStatusSchema = z
  .object({ status: z.enum(["draft", "published"], { error: "Status must be draft or published" }) })
  .strict();

export const listQuizzesQuerySchema = paginationQuerySchema
  .extend({
    limit: z.coerce.number().int().min(1).max(50).default(12),
    search: searchField,
    module: objectIdSchema.optional(),
    scope: z.enum(Object.values(SCOPES), { error: "Scope must be global or institution" }).optional(),
    status: z.enum(["draft", "in_review", "published", "all"], { error: "Status must be draft, in_review, published or all" }).default("all"),
    language: languageField.optional(),
  })
  .strict();

// ----- Questions -----

const questionText = z
  .string({ error: "Question text is required" })
  .trim()
  .min(L.questionMin, `Question must be at least ${L.questionMin} characters`)
  .max(L.questionMax, `Question must be at most ${L.questionMax} characters`);

const options = z
  .array(
    z
      .string({ error: "Each option must be text" })
      .trim()
      .min(1, "Options can't be empty")
      .max(L.optionMax, `Each option must be at most ${L.optionMax} characters`),
    { error: "Options must be a list" }
  )
  .length(OPTION_COUNT, `A question needs exactly ${OPTION_COUNT} options`)
  .refine((list) => new Set(list.map((o) => o.toLowerCase())).size === list.length, "Options must all be different");

const correctOptionIndex = wholeNumber("Correct option", 0, OPTION_COUNT - 1);

const explanation = z
  .string({ error: "An explanation is required" })
  .trim()
  .min(L.explanationMin, `Explanation must be at least ${L.explanationMin} characters`)
  .max(L.explanationMax, `Explanation must be at most ${L.explanationMax} characters`);

const marks = wholeNumber("Marks", 1, L.marksMax);

/** `correctOptionIndex` is 0–3, pointing at one of the four options. */
export const createQuestionSchema = z
  .object({ text: questionText, options, correctOptionIndex, explanation, marks: marks.default(1) })
  .strict();

export const updateQuestionSchema = z
  .object({
    text: questionText.optional(),
    options: options.optional(),
    correctOptionIndex: correctOptionIndex.optional(),
    explanation: explanation.optional(),
    marks: marks.optional(),
  })
  .strict()
  .refine(...atLeastOneField)
  .refine((data) => data.options === undefined || data.correctOptionIndex !== undefined, {
    message: "When changing the options, also say which one is correct",
    path: ["correctOptionIndex"],
  });

export const reorderQuestionsSchema = z
  .object({
    questionIds: z
      .array(objectIdSchema, { error: "questionIds must be a list of question IDs" })
      .min(1, "questionIds must not be empty")
      .max(L.questionsMax)
      .refine((ids) => new Set(ids).size === ids.length, "Each question can appear only once"),
  })
  .strict();

// ----- Attempts -----

/** Only the choice is accepted; scores, correctness and ownership are never taken from the client. */
export const saveAnswerSchema = z
  .object({ questionId: objectIdSchema, optionId: objectIdSchema.nullable() })
  .strict();

/** Submitting takes no input at all: marks are calculated from the saved answers. */
export const submitAttemptSchema = z.object({}).strict();

export const listAttemptsQuerySchema = paginationQuerySchema
  .extend({ limit: z.coerce.number().int().min(1).max(50).default(20), quiz: objectIdSchema.optional() })
  .strict();

export const resultsQuerySchema = paginationQuerySchema
  .extend({ limit: z.coerce.number().int().min(1).max(100).default(25) })
  .strict();

export const quizParamsSchema = z.object({ id: objectIdSchema });
export const questionParamsSchema = z.object({ id: objectIdSchema, questionId: objectIdSchema });
export const attemptParamsSchema = z.object({ attemptId: objectIdSchema });
