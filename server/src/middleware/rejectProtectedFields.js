import ApiError from "../utils/ApiError.js";

/**
 * Refuses (403) a request body that tries to set fields the server decides,
 * e.g. ownership or computed totals, instead of silently ignoring them.
 */
const rejectProtectedFields = (fields, message) => (req, res, next) => {
  const sent = fields.filter((field) => Object.hasOwn(req.body ?? {}, field));
  if (sent.length > 0) throw ApiError.forbidden(`${message}: ${sent.join(", ")}`);
  next();
};

export default rejectProtectedFields;
