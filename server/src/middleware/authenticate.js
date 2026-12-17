import ApiError from "../utils/ApiError.js";
import { AUTH_COOKIE_NAME, clearAuthCookie } from "../modules/auth/auth.cookies.js";
import { verifyAccessToken } from "../modules/auth/auth.tokens.js";
import { findActiveUserById } from "../modules/users/user.service.js";

/**
 * Requires a valid session. Reads the JWT from the HTTP-only cookie, verifies
 * it, and loads the user fresh from the database into `req.user`.
 */
const authenticate = async (req, res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    return next(ApiError.unauthorized("Please log in to continue"));
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (error) {
    clearAuthCookie(res);
    const message =
      error.name === "TokenExpiredError"
        ? "Your session has expired. Please log in again."
        : "Your session is invalid. Please log in again.";
    return next(ApiError.unauthorized(message));
  }

  const user = await findActiveUserById(payload.sub);
  if (!user) {
    // Account deleted or deactivated since the token was issued.
    clearAuthCookie(res);
    return next(ApiError.unauthorized("Your session is no longer valid. Please log in again."));
  }

  req.user = user;
  next();
};

export default authenticate;
