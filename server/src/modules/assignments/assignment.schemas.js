import { z } from "zod";
import { objectIdSchema, paginationQuerySchema } from "../../utils/queryParams.js";

const isoDateField = z
  .string()
  .trim()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid ISO date")
  .transform((v) => new Date(v));

export const createAssignmentSchema = z.object({
  classId: objectIdSchema,
  contentType: z.enum(["module", "quiz", "simulation"]),
  contentId: objectIdSchema,
  dueAt: isoDateField.nullable().optional(),
});

export const listAssignmentsQuerySchema = paginationQuerySchema.extend({
  classId: objectIdSchema.optional(),
});

export const assignmentIdParamsSchema = z.object({
  id: objectIdSchema,
});
