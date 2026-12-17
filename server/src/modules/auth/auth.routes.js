import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import { validateBody } from "../../middleware/validate.js";
import { createLoginLimiter, createRegisterLimiter } from "../../middleware/rateLimiters.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import { getCurrentUser, login, logout, register } from "./auth.controller.js";

const noStore = (req, res, next) => {
  // Auth responses contain personal data and must never be cached.
  res.set("Cache-Control", "no-store");
  next();
};

/** Built by a function so each app instance (e.g. in tests) gets fresh rate-limit counters. */
const createAuthRouter = ({ loginLimit, registerLimit } = {}) => {
  const router = Router();

  router.use(noStore);
  router.post("/register", createRegisterLimiter(registerLimit), validateBody(registerSchema), register);
  router.post("/login", createLoginLimiter(loginLimit), validateBody(loginSchema), login);
  router.post("/logout", logout);
  router.get("/me", authenticate, getCurrentUser);

  return router;
};

export default createAuthRouter;
