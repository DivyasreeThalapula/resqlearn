import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import { requireLearner, requireLearningAccess } from "../learning/learning.middleware.js";
import { validateBody } from "../../middleware/validate.js";
import { myProgress, syncProgress } from "./progress.controller.js";
import { progressSyncSchema } from "./progress.schemas.js";

const createProgressRouter = () => {
  const router = Router();
  router.get("/", authenticate, requireLearningAccess, requireLearner, myProgress);
  router.post("/sync", authenticate, requireLearningAccess, requireLearner, validateBody(progressSyncSchema), syncProgress);
  return router;
};

export default createProgressRouter;
