/**
 * Request validation with Zod. Failures go to the central error handler (400).
 *
 * - validateBody: replaces req.body with the cleaned data (trimmed,
 *   lower-cased, unknown fields rejected).
 * - validateParams / validateQuery: Express 5 makes req.query read-only, so
 *   the cleaned values are stored in req.validated.params / req.validated.query.
 */
export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) return next(result.error);
  req.body = result.data;
  next();
};

const validateInto = (key, read) => (schema) => (req, res, next) => {
  const result = schema.safeParse(read(req) ?? {});
  if (!result.success) return next(result.error);
  req.validated = { ...req.validated, [key]: result.data };
  next();
};

export const validateParams = validateInto("params", (req) => req.params);
export const validateQuery = validateInto("query", (req) => req.query);
