import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import { requireLearner, requireLearningAccess } from "../learning/learning.middleware.js";
import { myProgress } from "./progress.controller.js";

const createProgressRouter = () => {
  const router = Router();
  router.get("/", authenticate, requireLearningAccess, requireLearner, myProgress);
  return router;
};

export default createProgressRouter;
