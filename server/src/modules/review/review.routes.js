import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateBody } from "../../middleware/validate.js";
import { requireLearningAccess } from "../learning/learning.middleware.js";
import { ROLES } from "../users/user.roles.js";
import { createEntityReviewHandlers, queue } from "./review.controller.js";
import {
  addCommentSchema,
  approveReviewSchema,
  requestChangesSchema,
  submitReviewSchema,
} from "./review.schemas.js";

/** Sub-router mounted under /:id/review on modules, quizzes, and simulations (after loadVisible + requireManager). */
export const createEntityReviewRouter = (entityType, reqKey, serializeEntity) => {
  const router = Router({ mergeParams: true });
  const handlers = createEntityReviewHandlers(entityType, reqKey, serializeEntity);

  router.get("/", handlers.getHistory);
  router.post("/submit", validateBody(submitReviewSchema), handlers.submit);
  router.post("/approve", validateBody(approveReviewSchema), handlers.approve);
  router.post("/request-changes", validateBody(requestChangesSchema), handlers.requestChanges);
  router.post("/comments", validateBody(addCommentSchema), handlers.addComment);

  return router;
};

/** /api/reviews */
export const createReviewQueueRouter = () => {
  const router = Router();
  router.use(authenticate, requireLearningAccess, authorize(ROLES.SUPER_ADMIN, ROLES.INSTITUTION_ADMIN));
  router.get("/queue", queue);
  return router;
};
