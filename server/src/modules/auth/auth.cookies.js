import config from "../../config/env.js";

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

export const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE_NAME, cookieOptions());
};
