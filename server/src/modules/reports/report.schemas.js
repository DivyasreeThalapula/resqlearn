import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

const validateDateOrder = (data) => {
  if (data.from && data.to && data.from > data.to) return false;
  return true;
};

const dateOrderMessage = {
  message: '"from" date must be earlier than or equal to "to" date.',
  path: ["from"],
};

export const classReportParamsSchema = z.object({
  id: objectId,
  classId: objectId,
});

export const studentReportParamsSchema = z.object({
  id: objectId,
  studentId: objectId,
});

export const reportFilterQuerySchema = z
  .object({
    classId: objectId.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    format: z.enum(["json", "csv"]).optional().default("json"),
  })
  .refine(validateDateOrder, dateOrderMessage);

export const dateRangeQuerySchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    format: z.enum(["json", "csv"]).optional().default("json"),
  })
  .refine(validateDateOrder, dateOrderMessage);
