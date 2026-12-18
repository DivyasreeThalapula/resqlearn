import { Router } from "express";
import authenticate, { authenticateAllowingPasswordChange } from "../../middleware/authenticate.js";
import { validateBody } from "../../middleware/validate.js";
import {
  createLoginLimiter,
  createPasswordChangeLimiter,
  createRegisterLimiter,
} from "../../middleware/rateLimiters.js";
import { changePasswordSchema, loginSchema, registerSchema } from "./auth.schemas.js";
import { changePassword, getCurrentUser, login, logout, register, revokeSessions } from "./auth.controller.js";

const noStore = (req, res, next) => {
  // Auth responses contain personal data and must never be cached.
  res.set("Cache-Control", "no-store");
  next();
};

/** Built by a function so each app instance (e.g. in tests) gets fresh rate-limit counters. */
const createAuthRouter = ({ loginLimit, registerLimit, passwordChangeLimit } = {}) => {
  const router = Router();

  router.use(noStore);
  router.post("/register", createRegisterLimiter(registerLimit), validateBody(registerSchema), register);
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
