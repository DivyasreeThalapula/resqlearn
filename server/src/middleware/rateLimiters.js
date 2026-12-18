import { ipKeyGenerator, rateLimit } from "express-rate-limit";

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

const tooManyRequests = (message) => ({ success: false, message });

/** General limit for every /api request, per IP address. */
export const createApiLimiter = (limit = 100) =>
  rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: tooManyRequests("Too many requests, please try again later"),
  });

/**
 * Failed logins, counted per IP address + email. Students in one school often
 * share a single IP, so limiting by IP alone would let one person lock out a
 * whole classroom. Successful logins are not counted.
 */
export const createLoginLimiter = (limit = 10) =>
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
    message: tooManyRequests("Too many failed login attempts. Please wait 15 minutes and try again."),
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
    message: tooManyRequests("Too many incorrect attempts. Please wait 15 minutes and try again."),
  });

/** Account creation per IP address, generous enough for a class signing up together. */
export const createRegisterLimiter = (limit = 50) =>
  rateLimit({
    windowMs: ONE_HOUR,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: tooManyRequests("Too many accounts created from this network. Please try again later."),
  });
