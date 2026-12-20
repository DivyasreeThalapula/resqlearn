import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

export const classReportParamsSchema = z.object({
  id: objectId,
  classId: objectId,
});

export const studentReportParamsSchema = z.object({
  id: objectId,
  studentId: objectId,
});

export const reportFilterQuerySchema = z.object({
  classId: objectId.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  format: z.enum(["json", "csv"]).optional().default("json"),
});

export const dateRangeQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  format: z.enum(["json", "csv"]).optional().default("json"),
});
