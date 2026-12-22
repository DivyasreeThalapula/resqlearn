/**
 * An expected, client-facing error with an HTTP status code.
 * Throw it anywhere in a request; the central error handler turns it into JSON.
 */
export default class ApiError extends Error {
  /**
   * `code` is an optional machine-readable reason (e.g. "PASSWORD_CHANGE_REQUIRED")
   * that the client can act on without parsing the message.
   */
  constructor(statusCode, message, details, code) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.details = details;
    this.code = code;
  }

  static badRequest(message = "Bad request", details) {
    return new ApiError(400, message, details);
  }

  static unauthorized(message = "Authentication required") {
    return new ApiError(401, message);
  }

  static forbidden(message = "You do not have permission to do this", code) {
    return new ApiError(403, message, undefined, code);
  }

  static notFound(message = "Resource not found") {
    return new ApiError(404, message);
  }

  static conflict(message = "Conflict", details) {
    return new ApiError(409, message, details);
  }

  static serviceUnavailable(message = "Service unavailable") {
    return new ApiError(503, message);
  }
}
