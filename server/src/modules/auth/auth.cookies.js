import config from "../../config/env.js";
import { MFA_CHALLENGE_TTL_SECONDS, signAccessToken, signMfaChallengeToken } from "./auth.tokens.js";

export const AUTH_COOKIE_NAME = "resq_token";

// The same options must be used to set and to clear the cookie, otherwise the
// browser treats them as different cookies and logout silently fails.
const cookieOptions = () => ({
  httpOnly: true, // not readable by JavaScript, so XSS cannot steal it
  secure: config.auth.cookieSecure, // HTTPS only (always in production)
  sameSite: config.auth.cookieSameSite, // not sent on cross-site requests (CSRF protection)
  path: "/api", // only sent to the API, never to page or asset requests
});

export const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: config.auth.tokenTtlSeconds * 1000,
  });
};

/**
 * Starts (or renews) the browser's session for this user at their current
 * token version. `mfa: true` only after a correct two-step code, or when
 * renewing a session that already passed one (req.auth.mfa).
 */
export const issueSession = (res, user, { mfa = false } = {}) => {
  setAuthCookie(res, signAccessToken(user._id, user.tokenVersion ?? 0, { mfa }));
};

// ----- Two-step sign-in challenge cookie -----
export const MFA_CHALLENGE_COOKIE_NAME = "resq_mfa";
const challengeCookieOptions = () => ({ ...cookieOptions(), path: "/api/auth/mfa" });

export const setMfaChallengeCookie = (res, user) => {
  res.cookie(MFA_CHALLENGE_COOKIE_NAME, signMfaChallengeToken(user._id, user.tokenVersion ?? 0), {
    ...challengeCookieOptions(),
    maxAge: MFA_CHALLENGE_TTL_SECONDS * 1000,
  });
};

export const clearMfaChallengeCookie = (res) => {
  res.clearCookie(MFA_CHALLENGE_COOKIE_NAME, challengeCookieOptions());
};

export const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE_NAME, cookieOptions());
};
