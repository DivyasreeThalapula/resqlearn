import ApiError from "../utils/ApiError.js";
import { AUTH_COOKIE_NAME, clearAuthCookie } from "../modules/auth/auth.cookies.js";
import { verifyAccessToken } from "../modules/auth/auth.tokens.js";
import { isWaitingForGuardianConsent } from "../modules/privacy/privacy.rules.js";
import { findActiveUserById } from "../modules/users/user.service.js";

export const PASSWORD_CHANGE_REQUIRED = "PASSWORD_CHANGE_REQUIRED";
export const GUARDIAN_CONSENT_REQUIRED = "GUARDIAN_CONSENT_REQUIRED";

/**
 * Requires a valid session. Reads the JWT from the HTTP-only cookie, verifies
 * it, and loads the user fresh from the database into `req.user`.
 *
 * A token is also rejected when its `ver` no longer matches the user's
 * `tokenVersion` (the password was changed or reset, or the user signed out
 * everywhere). Tokens issued before versions existed have no `ver` and count
 * as version 0, so deploying this logs nobody out.
 *
 * While an account must change its password, only routes built with
 * `allowPasswordChange` (who am I, log out, change password) are open; every
 * other route answers 403 with code PASSWORD_CHANGE_REQUIRED.
 *
 * With REQUIRE_GUARDIAN_CONSENT on, a student who may be under 18 and has no
 * guardian consent recorded can only use those routes and the privacy routes
 * (`allowPendingConsent`); everything else answers 403 with code
 * GUARDIAN_CONSENT_REQUIRED.
 */
const createAuthenticate =
  ({ allowPasswordChange = false, allowPendingConsent = allowPasswordChange } = {}) =>
  async (req, res, next) => {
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
      clearAuthCookie(res);
      return next(ApiError.unauthorized("Your session is no longer valid. Please log in again."));
    }

    // Only a missing claim means version 0 (old tokens); `ver: null` is invalid.
    const tokenVersion = payload.ver === undefined ? 0 : payload.ver;
    if (!Number.isInteger(tokenVersion) || tokenVersion !== (user.tokenVersion ?? 0)) {
      clearAuthCookie(res);
      return next(ApiError.unauthorized("Your session has ended. Please log in again."));
    }

    req.user = user;

    if (user.mustChangePassword && !allowPasswordChange) {
      return next(
        ApiError.forbidden("Please change your password before continuing.", PASSWORD_CHANGE_REQUIRED)
      );
    }

    if (!allowPendingConsent && isWaitingForGuardianConsent(user)) {
      return next(
        ApiError.forbidden(
          "Your school needs to record consent from your parent or guardian before you can continue.",
          GUARDIAN_CONSENT_REQUIRED
        )
      );
    }

    next();
  };

const authenticate = createAuthenticate();

/** For the few routes a user who must change their password may still use. */
export const authenticateAllowingPasswordChange = createAuthenticate({ allowPasswordChange: true });

/** For the privacy routes: open while guardian consent is pending, not while a password change is due. */
export const authenticateAllowingPendingConsent = createAuthenticate({ allowPendingConsent: true });

export default authenticate;
