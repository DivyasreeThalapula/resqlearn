import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateParams, validateQuery } from "../../middleware/validate.js";
import { idParamsSchema } from "../../utils/queryParams.js";
import { loadAccessibleInstitution } from "../institutions/institution.middleware.js";
import { ROLES } from "../users/user.roles.js";
import * as reports from "./report.controller.js";
import {
  classReportParamsSchema,
  dateRangeQuerySchema,
  reportFilterQuerySchema,
  studentReportParamsSchema,
} from "./report.schemas.js";

const { SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER } = ROLES;

/** Mounted at /api/institutions/:id/reports */
export const createInstitutionReportRouter = () => {
  const router = Router({ mergeParams: true });
  router.use(authenticate);
  router.use(authorize(SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER));
  router.use(validateParams(idParamsSchema), loadAccessibleInstitution);

  // Institution-wide summary (admins only; supports ?classId=&from=&to=&format=csv)
  router.get(
    "/",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    validateQuery(reportFilterQuerySchema),
    reports.getInstitutionReport
  );

  // Per-class report (teachers scoped to classes they teach; admins see all)
  router.get(
    "/classes/:classId",
    validateParams(classReportParamsSchema),
    validateQuery(dateRangeQuerySchema),
    reports.getClassReport
  );

  // Single-student detail (teachers strictly scoped to their own classes)
  router.get(
    "/students/:studentId",
    validateParams(studentReportParamsSchema),
    reports.getStudentReport
  );

  return router;
};

/** Mounted at /api/reports (super-admin platform totals) */
export const createPlatformReportRouter = () => {
  const router = Router();
  router.use(authenticate);
  router.get(
    "/platform",
    authorize(SUPER_ADMIN),
    validateQuery(dateRangeQuerySchema),
    reports.getPlatformReport
  );
  return router;
};
