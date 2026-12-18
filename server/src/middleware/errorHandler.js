import mongoose from "mongoose";
import { ZodError } from "zod";
import config from "../config/env.js";
import ApiError from "../utils/ApiError.js";

/**
 * Converts any error into a consistent JSON response:
 *   { success: false, message, details? }
 * Unexpected (5xx) errors are logged in full but shown to clients only as a
 * generic message, so internals never leak in production.
 */
// Express recognises error handlers by their four parameters, so `next` must stay.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = 500;
  let message = "Internal server error";
  let details;
  let code;

  if (err instanceof ApiError) {
    ({ statusCode, message, details, code } = err);
  } else if (err instanceof ZodError) {
    statusCode = 400;
    message = "Validation failed";
    details = err.issues.map((issue) => ({
      // Unknown-field errors have no path; name the offending keys instead.
      field: issue.path.join(".") || issue.keys?.join(", ") || null,
      message: issue.message,
    }));
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = "Validation failed";
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid value for "${err.path}"`;
  } else if (err?.code === 11000) {
    statusCode = 409;
    message = "A record with these details already exists";
    details = Object.keys(err.keyPattern ?? {}).map((field) => ({ field }));
  } else if (err?.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Request body contains invalid JSON";
  } else if (err?.type === "entity.too.large") {
    statusCode = 413;
    message = "Request body is too large";
  } else if (Number.isInteger(err?.status) && err.status >= 400 && err.status < 500) {
    // Other client errors raised by Express or its middleware.
    statusCode = err.status;
    message = err.expose ? err.message : "Bad request";
  }

  if (statusCode >= 500) {
    // Full error and stack go to the log only; the client gets a generic message.
    (req.log ?? console).error({ err }, "Request failed with a server error");
  }

  const body = { success: false, message };
  if (code) body.code = code;
  // Users can quote this ID; it matches the X-Request-Id header and the logs.
  if (req.id) body.requestId = String(req.id);
  if (details?.length) body.details = details;
  if (statusCode >= 500 && !config.isProduction && err?.stack) body.stack = err.stack;

  res.status(statusCode).json(body);
};

export default errorHandler;
