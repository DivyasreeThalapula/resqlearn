import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import ApiError from "../../utils/ApiError.js";
import { ROLES } from "../users/user.roles.js";
import * as progress from "../progress/progress.controller.js";
import { ENTITY_TYPES } from "../review/review.constants.js";
import { createEntityReviewRouter } from "../review/review.routes.js";
import * as learning from "./learning.controller.js";
import { toPublicModule } from "./learning.serializer.js";
import { loadVisibleModule, requireLearner, requireLearningAccess, requireModuleManager } from "./learning.middleware.js";
import {
  createLessonSchema,
  createModuleSchema,
  lastLessonSchema,
  lessonParamsSchema,
  listModulesQuerySchema,
  moduleParamsSchema,
  moduleStatusSchema,
  PROTECTED_MODULE_FIELDS,
  reorderLessonsSchema,
  superAdminCreateModuleSchema,
  updateLessonSchema,
  updateModuleSchema,
} from "./learning.schemas.js";

const { SUPER_ADMIN, INSTITUTION_ADMIN } = ROLES;

const rejectProtectedFields = (fields, message) => (req, res, next) => {
  const sent = fields.filter((field) => Object.hasOwn(req.body ?? {}, field));
  if (sent.length > 0) throw ApiError.forbidden(`${message}: ${sent.join(", ")}`);
  next();
};

/** Super admins choose global or an institution; institution admins can't choose (403 if they try). */
const validateModuleCreate = (req, res, next) => {
  if (req.user.role === SUPER_ADMIN) return validateBody(superAdminCreateModuleSchema)(req, res, next);
  return rejectProtectedFields(
    ["scope", "institution"],
    "Institution admins can only create modules for their own institution. Remove"
  )(req, res, () => validateBody(createModuleSchema)(req, res, next));
};

const createLearningRouter = () => {
  const router = Router();
  router.use(authenticate, requireLearningAccess);

  router.get("/", validateQuery(listModulesQuerySchema), learning.list);
  router.post("/", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), validateModuleCreate, learning.create);

  // Everything below works on one module the user can see (404 otherwise).
  const one = Router({ mergeParams: true });
  router.use("/:id", validateParams(moduleParamsSchema), loadVisibleModule, one);

  one.get("/", learning.getOne);
  one.patch(
    "/",
    requireModuleManager,
    rejectProtectedFields(PROTECTED_MODULE_FIELDS, "These fields can't be changed here"),
    validateBody(updateModuleSchema),
    learning.update
  );
  one.delete("/", requireModuleManager, learning.remove);
  one.patch("/status", requireModuleManager, validateBody(moduleStatusSchema), learning.setStatus);
  one.use("/review", requireModuleManager, createEntityReviewRouter(ENTITY_TYPES.MODULE, "module", toPublicModule));

  one.get("/lessons", learning.lessons);
  one.post("/lessons", requireModuleManager, validateBody(createLessonSchema), learning.addLesson);
  one.put("/lessons/order", requireModuleManager, validateBody(reorderLessonsSchema), learning.reorder);
  one.get("/lessons/:lessonId", validateParams(lessonParamsSchema), learning.getLesson);
  one.patch(
    "/lessons/:lessonId",
    requireModuleManager,
    validateParams(lessonParamsSchema),
    validateBody(updateLessonSchema),
    learning.editLesson
  );
  one.delete("/lessons/:lessonId", requireModuleManager, validateParams(lessonParamsSchema), learning.removeLesson);

  // Learners: the module, its lessons and their progress in one response, for offline reading.
  one.get("/offline", requireLearner, learning.offlineBundle);

  // The logged-in learner's own progress in this module.
  one.get("/progress", requireLearner, progress.getProgress);
  one.put("/progress/last-lesson", requireLearner, validateBody(lastLessonSchema), progress.updateLastLesson);
  one.post("/progress/lessons/:lessonId", requireLearner, validateParams(lessonParamsSchema), progress.completeLesson);
  one.delete("/progress/lessons/:lessonId", requireLearner, validateParams(lessonParamsSchema), progress.uncompleteLesson);

  return router;
};

export default createLearningRouter;
