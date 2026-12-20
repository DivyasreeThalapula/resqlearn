import { Router } from "express";
import rateLimit from "express-rate-limit";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { idParamsSchema } from "../../utils/queryParams.js";
import {
  loadAccessibleInstitution,
  requireActiveInstitution,
} from "../institutions/institution.middleware.js";
import { ROLES } from "../users/user.roles.js";
import * as classes from "./class.controller.js";
import {
  classParamsSchema,
  createClassSchema,
  createJoinCodeSchema,
  csvImportSchema,
  joinRequestParamsSchema,
  joinWithCodeSchema,
  listClassesQuerySchema,
  listJoinRequestsQuerySchema,
  moveStudentSchema,
  updateClassSchema,
} from "./class.schemas.js";

const { SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER, STUDENT } = ROLES;

const createJoinCodeLimiter = (limit = 10) =>
  rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many join attempts. Please wait and try again.",
    },
  });

/**
 * Mounted at /api/institutions/:id/classes
 */
export const createInstitutionClassRouter = () => {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.use(authorize(SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER));
  router.use(validateParams(idParamsSchema), loadAccessibleInstitution);

  // CSV Import (admins only)
  router.get(
    "/import/template",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    classes.downloadCsvTemplate
  );
  router.post(
    "/import/preview",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    requireActiveInstitution,
    validateBody(csvImportSchema),
    classes.previewCsvImport
  );
  router.post(
    "/import",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    requireActiveInstitution,
    validateBody(csvImportSchema),
    classes.commitCsvImport
  );

  // Join requests (admins only)
  router.get(
    "/join-requests",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    validateQuery(listJoinRequestsQuerySchema),
    classes.listJoinRequests
  );
  router.post(
    "/join-requests/:requestId/approve",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    requireActiveInstitution,
    validateParams(joinRequestParamsSchema),
    classes.approveJoinRequest
  );

  // Classes CRUD
  router.get("/", validateQuery(listClassesQuerySchema), classes.listClasses);
  router.post(
    "/",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    requireActiveInstitution,
    validateBody(createClassSchema),
    classes.createClass
  );
  router.get("/:classId", validateParams(classParamsSchema), classes.getClass);
  router.patch(
    "/:classId",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    validateParams(classParamsSchema),
    validateBody(updateClassSchema),
    classes.updateClass
  );
  router.post(
    "/:classId/archive",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    validateParams(classParamsSchema),
    classes.archiveClass
  );
  router.post(
    "/:classId/move-student",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    requireActiveInstitution,
    validateParams(classParamsSchema),
    validateBody(moveStudentSchema),
    classes.moveStudent
  );

  // Join code creation per class (admins only)
  router.post(
    "/:classId/join-codes",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    requireActiveInstitution,
    validateParams(classParamsSchema),
    validateBody(createJoinCodeSchema),
    classes.createJoinCode
  );

  return router;
};

/**
 * Mounted at /api/classes (learner join-with-code endpoint, rate-limited)
 */
export const createClassJoinRouter = ({ joinLimit } = {}) => {
  const router = Router();
  router.use(authenticate);
  router.post(
    "/join",
    authorize(STUDENT),
    createJoinCodeLimiter(joinLimit),
    validateBody(joinWithCodeSchema),
    classes.joinWithCode
  );
  return router;
};
