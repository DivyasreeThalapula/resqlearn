/**
 * Validates req.body against a Zod schema. On success the body is replaced
 * by the cleaned data (trimmed, lower-cased, unknown fields rejected);
 * on failure the ZodError goes to the central error handler (400).
 */
export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) return next(result.error);
  req.body = result.data;
  next();
};
