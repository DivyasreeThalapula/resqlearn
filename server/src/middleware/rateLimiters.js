import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import config from "../config/env.js";
import { AUTH_COOKIE_NAME } from "../modules/auth/auth.cookies.js";
import { verifyAccessToken } from "../modules/auth/auth.tokens.js";

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

/**
 * Every limiter answers 429 with the usual error shape, including the request
 * ID (like errorHandler does) so a blocked user can quote it.
 */
const tooManyRequests = (message) => ({
  handler: (req, res, next, options) => {
    const body = { success: false, message };
    if (req.id) body.requestId = String(req.id);
    res.status(options.statusCode).json(body);
  },
});

/**
 * Who a request counts against: the signed-in user if the login cookie carries
 * a correctly signed token, otherwise the IP address. Only the signature is
 * checked (no database lookup), so this stays cheap; a forged or expired token
 * simply counts as signed out. Cached on the request.
 */
export const identifyRequester = (req) => {
  if (!req.rateLimitIdentity) {
    let identity = null;
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (token) {
      try {
        const { sub } = verifyAccessToken(token);
        if (sub) identity = { key: `user:${sub}`, signedIn: true };
      } catch {
        // Invalid or expired: treat as signed out.
      }
    }
    req.rateLimitIdentity = identity ?? { key: `ip:${ipKeyGenerator(req.ip)}`, signedIn: false };
  }
  return req.rateLimitIdentity;
};

/**
 * General limit for every /api request. Students in one school usually share a
 * single public IP address, so signed-in requests are counted per user, and
 * only signed-out requests are counted per IP. The health and readiness checks
 * are not limited.
 */
export const createApiLimiter = ({ user = config.rateLimits.user, anonymous = config.rateLimits.anonymous } = {}) =>
  rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit: (req) => (identifyRequester(req).signedIn ? user : anonymous),
    keyGenerator: (req) => identifyRequester(req).key,
    skip: (req) => req.path === "/health" || req.path === "/ready",
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ...tooManyRequests("Too many requests, please try again later"),
  });

/**
 * Failed logins, counted per IP address + email. Students in one school often
 * share a single IP, so limiting by IP alone would let one person lock out a
 * whole classroom. Successful logins are not counted.
 */
export const createLoginLimiter = (limit = config.rateLimits.loginFailures) =>
  rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => {
      const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
      return `${ipKeyGenerator(req.ip)}|${email}`;
    },
    ...tooManyRequests("Too many failed login attempts. Please wait 15 minutes and try again."),
  });

/**
 * Wrong current passwords on the change-password form, counted per signed-in
 * user, so someone holding an unlocked session can't brute-force the password.
 * Must run after `authenticate`. Successful changes are not counted.
 */
export const createPasswordChangeLimiter = (limit = 5) =>
  rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => `user:${req.user?._id ?? "anonymous"}`,
    ...tooManyRequests("Too many incorrect attempts. Please wait 15 minutes and try again."),
  });

/** Account creation per IP address, generous enough for a class signing up together. */
export const createRegisterLimiter = (limit = config.rateLimits.register) =>
  rateLimit({
    windowMs: ONE_HOUR,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ...tooManyRequests("Too many accounts created from this network. Please try again later."),
  });
