import { Router } from "express";
import authenticate, { authenticateAllowingPasswordChange } from "../../middleware/authenticate.js";
import { validateBody } from "../../middleware/validate.js";
import {
  createLoginLimiter,
  createPasswordChangeLimiter,
  createRegisterLimiter,
} from "../../middleware/rateLimiters.js";
import config from "../../config/env.js";
import ApiError from "../../utils/ApiError.js";
import { REGISTRATION_MODES } from "../privacy/privacy.constants.js";
import { changePasswordSchema, loginSchema, registerSchema } from "./auth.schemas.js";
import { changePassword, getCurrentUser, login, logout, register, revokeSessions } from "./auth.controller.js";

const noStore = (req, res, next) => {
  // Auth responses contain personal data and must never be cached.
  res.set("Cache-Control", "no-store");
  next();
};

export const REGISTRATION_CLOSED = "REGISTRATION_CLOSED";

/** PUBLIC_REGISTRATION=closed: only institutions create accounts. */
const requireOpenRegistration = (mode) => (req, res, next) => {
  if (mode === REGISTRATION_MODES.CLOSED) {
    throw ApiError.forbidden(
      "Public sign-up is closed. Ask your school or college to create your account.",
      REGISTRATION_CLOSED
    );
  }
  next();
};

/**
 * Built by a function so each app instance (e.g. in tests) gets fresh
 * rate-limit counters. `publicRegistration` lets tests try both modes.
 */
const createAuthRouter = ({
  loginLimit,
  registerLimit,
  passwordChangeLimit,
  publicRegistration = config.privacy.publicRegistration,
} = {}) => {
  const router = Router();

  router.use(noStore);
  router.post(
    "/register",
    createRegisterLimiter(registerLimit),
    requireOpenRegistration(publicRegistration),
    validateBody(registerSchema),
    register
  );
  router.post("/login", createLoginLimiter(loginLimit), validateBody(loginSchema), login);
  router.post("/logout", logout);

  // These three stay open while an account must change its password.
  router.get("/me", authenticateAllowingPasswordChange, getCurrentUser);
  router.patch(
    "/password",
    authenticateAllowingPasswordChange,
    createPasswordChangeLimiter(passwordChangeLimit),
    validateBody(changePasswordSchema),
    changePassword
  );

  router.post("/sessions/revoke", authenticate, revokeSessions);

  return router;
};

export default createAuthRouter;
