import { z } from "zod";
import { objectIdSchema, paginationQuerySchema } from "../../utils/queryParams.js";

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export const parseStrictDate = (value, { endOfDay = false } = {}) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const d = new Date(
      Date.UTC(
        year,
        month - 1,
        day,
        endOfDay ? 23 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 999 : 0
      )
    );
    if (
      d.getUTCFullYear() !== year ||
      d.getUTCMonth() !== month - 1 ||
      d.getUTCDate() !== day
    ) {
      return Number.NaN;
    }
    return d;
  }

  // Reject bare numeric strings or non-ISO-like garbage that Date.parse might coerce oddly.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/i.test(trimmed)) {
    return Number.NaN;
  }
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return Number.NaN;
  if (endOfDay && /T00:00:00(\.000)?(Z|\+00:00)$/i.test(trimmed)) {
    d.setUTCHours(23, 59, 59, 999);
  }
  return d;
};

const dateRangeFields = {
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
};

const isValidDate = (d) => d instanceof Date && !Number.isNaN(d.getTime());

const refineDateRange = (data, ctx) => {
  const hasFrom = data.from !== undefined && data.from !== "";
  const hasTo = data.to !== undefined && data.to !== "";
  const fromDate = hasFrom ? parseStrictDate(data.from, { endOfDay: false }) : null;
  const toDate = hasTo ? parseStrictDate(data.to, { endOfDay: true }) : null;

  if (hasFrom && !isValidDate(fromDate)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["from"],
      message: "Invalid 'from' calendar date",
    });
  }
  if (hasTo && !isValidDate(toDate)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["to"],
      message: "Invalid 'to' calendar date",
    });
  }
  if (isValidDate(fromDate) && isValidDate(toDate) && fromDate > toDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["from"],
      message: "'from' date cannot be later than 'to' date",
    });
  }
};


export const teacherClassesQuerySchema = paginationQuerySchema
  .extend({
    status: z.enum(["active", "archived", "all"]).optional().default("all"),
    ...dateRangeFields,
  })
  .superRefine(refineDateRange);

export const teacherClassParamsSchema = z.object({
  classId: objectIdSchema,
});

export const teacherClassQuerySchema = paginationQuerySchema
  .extend({
    ...dateRangeFields,
  })
  .superRefine(refineDateRange);

export const teacherStudentParamsSchema = z.object({
  classId: objectIdSchema,
  studentId: objectIdSchema,
});

export const teacherStudentQuerySchema = z
  .object({
    ...dateRangeFields,
  })
  .superRefine(refineDateRange);

export const institutionReportQuerySchema = paginationQuerySchema
  .extend({
    classId: objectIdSchema.optional(),
    institutionId: objectIdSchema.optional(),
    ...dateRangeFields,
  })
  .superRefine(refineDateRange);

export const platformReportQuerySchema = z
  .object({
    ...dateRangeFields,
  })
  .superRefine(refineDateRange);

const toValidDate = (d) => (d instanceof Date && !Number.isNaN(d.getTime()) ? d : null);

export const normalizedDateRange = ({ from, to }) => ({
  fromDate: from ? toValidDate(parseStrictDate(from, { endOfDay: false })) : null,
  toDate: to ? toValidDate(parseStrictDate(to, { endOfDay: true })) : null,
});