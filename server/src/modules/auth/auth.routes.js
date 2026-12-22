import { Router } from "express";
import authenticate, { authenticateAllowingMfaSetup, authenticateAllowingPasswordChange } from "../../middleware/authenticate.js";
import { validateBody } from "../../middleware/validate.js";
import {
  createEmailLinkLimiter,
  createEmailResendLimiter,
  createForgotPasswordLimiter,
  createLoginLimiter,
  createMfaLimiter,
  createPasswordChangeLimiter,
  createRegisterLimiter,
} from "../../middleware/rateLimiters.js";
import config from "../../config/env.js";
import ApiError from "../../utils/ApiError.js";
import { REGISTRATION_MODES } from "../privacy/privacy.constants.js";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  mfaChallengeSchema,
  mfaCodeSchema,
  mfaDisableSchema,
  preferencesSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "./auth.schemas.js";
import {
  capabilities,
  challengeFrom,
  changePassword,
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  mfaChallenge,
  mfaDisable,
  mfaEnable,
  mfaRecoveryCodes,
  mfaSetup,
  mfaStatus,
  register,
  resendVerification,
  updatePreferences,
  resetPassword,
  revokeSessions,
  verifyEmail,
} from "./auth.controller.js";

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
  forgotPasswordLimit,
  emailLinkLimit,
  emailResendLimit,
  mfaLimit,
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
  // Open while a password change or two-step setup is due, so those screens can be shown in the right language.
  router.patch("/preferences", authenticateAllowingPasswordChange, validateBody(preferencesSchema), updatePreferences);

  // Email: verification and password reset (issue #15).
  router.get("/capabilities", capabilities);
  router.post(
    "/password/forgot",
    createForgotPasswordLimiter(forgotPasswordLimit),
    validateBody(forgotPasswordSchema),
    forgotPassword
  );
  router.post("/password/reset", createEmailLinkLimiter(emailLinkLimit), validateBody(resetPasswordSchema), resetPassword);
  router.post("/email/verify", createEmailLinkLimiter(emailLinkLimit), validateBody(verifyEmailSchema), verifyEmail);
  router.post(
    "/email/resend",
    authenticateAllowingPasswordChange,
    createEmailResendLimiter(emailResendLimit),
    resendVerification
  );

  // Two-step sign-in (issue #15). Wrong codes are limited per account.
  const perChallenge = createMfaLimiter({ limit: mfaLimit, key: (req) => challengeFrom(req)?.userId ?? null });
  const perUser = createMfaLimiter({ limit: mfaLimit, key: (req) => (req.user ? String(req.user._id) : null) });
  router.post("/mfa/challenge", perChallenge, validateBody(mfaChallengeSchema), mfaChallenge);
  router.get("/mfa", authenticateAllowingMfaSetup, mfaStatus);
  router.post("/mfa/setup", authenticateAllowingMfaSetup, mfaSetup);
  router.post("/mfa/enable", authenticateAllowingMfaSetup, perUser, validateBody(mfaCodeSchema), mfaEnable);
  router.post("/mfa/disable", authenticate, perUser, validateBody(mfaDisableSchema), mfaDisable);
  router.post("/mfa/recovery-codes", authenticate, perUser, validateBody(mfaCodeSchema), mfaRecoveryCodes);

  return router;
};

export default createAuthRouter;
