import { z } from "zod";
import { objectIdSchema, paginationQuerySchema, searchField } from "../../utils/queryParams.js";
import { atLeastOneField, clearable, collapseSpaces } from "../../utils/schemaHelpers.js";
import { SCOPES } from "../learning/learning.constants.js";
import { sourceReferencesField } from "../review/review.schemas.js";
import { PROTECTED_GOVERNANCE_FIELDS } from "../review/review.service.js";
import { SAFETY_RATINGS, SCENE_KEY_PATTERN, SCENE_TYPES, SIMULATION_LIMITS } from "./simulation.constants.js";

const L = SIMULATION_LIMITS;

const text = (label, min, max) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

const wholeNumber = (label, min, max) =>
  z
    .number({ error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max}`);

const title = text("Title", L.titleMin, L.titleMax).transform(collapseSpaces);
const description = clearable(z.string().trim().max(L.descriptionMax, `Description must be at most ${L.descriptionMax} characters`));
const maxRuns = wholeNumber("Maximum runs", 1, L.maxRunsMax);

/**
 * Ownership is never accepted: the simulation copies scope and institution from
 * its learning module. Status and counts are decided by the server, and the
 * scenario itself is only saved through PUT /scenes.
 */
export const PROTECTED_SIMULATION_FIELDS = Object.freeze([
  "scope",
  "institution",
  "status",
  "publishedAt",
  "sceneCount",
  "scenes",
  "startScene",
  "createdBy",
  "updatedBy",
  ...PROTECTED_GOVERNANCE_FIELDS,
]);

export const createSimulationSchema = z
  .object({
    learningModule: objectIdSchema,
    title,
    description,
    maxRuns: maxRuns.optional(),
    sourceReferences: sourceReferencesField.optional(),
  })
  .strict();

/** Moving a simulation to another module isn't supported (it would change its owner). */
export const updateSimulationSchema = z
  .object({
    title: title.optional(),
    description,
    maxRuns: maxRuns.optional(),
    sourceReferences: sourceReferencesField.optional(),
  })
  .strict()
  .refine(...atLeastOneField);

export const simulationStatusSchema = z
  .object({ status: z.enum(["draft", "published"], { error: "Status must be draft or published" }) })
  .strict();

export const listSimulationsQuerySchema = paginationQuerySchema
  .extend({
    limit: z.coerce.number().int().min(1).max(50).default(12),
    search: searchField,
    module: objectIdSchema.optional(),
    scope: z.enum(Object.values(SCOPES), { error: "Scope must be global or institution" }).optional(),
    status: z.enum(["draft", "in_review", "published", "all"], { error: "Status must be draft, in_review, published or all" }).default("all"),
  })
  .strict();

// ----- Scenario (saved as a draft; the full rules are checked when publishing) -----

const sceneKey = z
  .string({ error: "Scene key is required" })
  .trim()
  .regex(SCENE_KEY_PATTERN, "Scene keys use lowercase letters, numbers and dashes (up to 40 characters)");

const choiceSchema = z
  .object({
    // Optional: the ID from GET /scenes. Sending it back keeps the choice's ID
    // across saves; a new or unknown ID gets a fresh one (see saveScenario).
    id: objectIdSchema.optional(),
    text: text("Choice text", L.choiceTextMin, L.choiceTextMax),
    nextScene: sceneKey,
    feedback: text("Feedback", L.feedbackMin, L.feedbackMax),
    safetyRating: z.enum(SAFETY_RATINGS, { error: "Safety rating must be safe, partial or unsafe" }),
    points: wholeNumber("Points", 0, L.pointsMax),
  })
  .strict();

const decisionSceneSchema = z
  .object({
    key: sceneKey,
    type: z.literal(SCENE_TYPES.DECISION),
    title: text("Scene title", L.sceneTitleMin, L.sceneTitleMax),
    text: text("Scene text", L.sceneTextMin, L.sceneTextMax),
    // A draft may still be missing choices; publishing needs 2–4.
    choices: z.array(choiceSchema, { error: "Choices must be a list" }).max(L.choicesMax, `A scene can have at most ${L.choicesMax} choices`).default([]),
  })
  .strict();

const endingSceneSchema = z
  .object({
    key: sceneKey,
    type: z.literal(SCENE_TYPES.ENDING),
    title: text("Scene title", L.sceneTitleMin, L.sceneTitleMax),
    text: text("Scene text", L.sceneTextMin, L.sceneTextMax),
    outcome: z.enum(SAFETY_RATINGS, { error: "Outcome must be safe, partial or unsafe" }),
    debrief: text("Debrief", L.debriefMin, L.debriefMax),
  })
  .strict();

export const scenarioSchema = z
  .object({
    startScene: sceneKey.nullable(),
    scenes: z
      .array(z.discriminatedUnion("type", [decisionSceneSchema, endingSceneSchema]), { error: "Scenes must be a list" })
      .max(L.scenesMax, `A simulation can have at most ${L.scenesMax} scenes`),
  })
  .strict()
  .refine((data) => new Set(data.scenes.map((s) => s.key)).size === data.scenes.length, {
    message: "Scene keys must all be different",
    path: ["scenes"],
  })
  .refine((data) => data.startScene === null || data.scenes.some((s) => s.key === data.startScene), {
    message: "The start scene must be one of the scenes",
    path: ["startScene"],
  })
  .refine(
    (data) => {
      const ids = data.scenes.flatMap((s) => (s.choices ?? []).map((c) => c.id?.toLowerCase()).filter(Boolean));
      return new Set(ids).size === ids.length;
    },
    { message: "Each choice ID can only be used once", path: ["scenes"] }
  );

// ----- Runs -----

/** Only a choice ID and the revision it was made on are accepted: never points, ratings or the next scene. */
export const submitChoiceSchema = z
  .object({ choiceId: objectIdSchema, revision: z.number({ error: "Revision must be a number" }).int().min(0) })
  .strict();

export const listRunsQuerySchema = paginationQuerySchema
  .extend({ limit: z.coerce.number().int().min(1).max(50).default(20), simulation: objectIdSchema.optional() })
  .strict();

export const resultsQuerySchema = paginationQuerySchema
  .extend({ limit: z.coerce.number().int().min(1).max(100).default(25) })
  .strict();

export const simulationParamsSchema = z.object({ id: objectIdSchema });
export const runParamsSchema = z.object({ runId: objectIdSchema });
