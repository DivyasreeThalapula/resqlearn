import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateParams, validateQuery } from "../../middleware/validate.js";
import { ROLES } from "../users/user.roles.js";
import * as reports from "./report.controller.js";
import {
  institutionReportQuerySchema,
  platformReportQuerySchema,
  teacherClassParamsSchema,
  teacherClassQuerySchema,
  teacherClassesQuerySchema,
  teacherStudentParamsSchema,
  teacherStudentQuerySchema,
} from "./report.schemas.js";

const { SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER } = ROLES;

const createReportRouter = () => {
  const router = Router();
  router.use(authenticate);

  router.get(
    "/teacher/classes",
    authorize(TEACHER),
    validateQuery(teacherClassesQuerySchema),
    reports.listTeacherClasses
  );
  router.get(
    "/teacher/classes/:classId",
    authorize(TEACHER),
    validateParams(teacherClassParamsSchema),
    validateQuery(teacherClassQuerySchema),
    reports.teacherClassReport
  );
  router.get(
    "/teacher/classes/:classId/export.csv",
    authorize(TEACHER),
    validateParams(teacherClassParamsSchema),
    validateQuery(teacherClassQuerySchema),
    reports.teacherClassReportCsv
  );
  router.get(
    "/teacher/classes/:classId/students/:studentId",
    authorize(TEACHER),
    validateParams(teacherStudentParamsSchema),
    validateQuery(teacherStudentQuerySchema),
    reports.teacherStudentDetail
  );

  router.get(
    "/institution",
    authorize(INSTITUTION_ADMIN),
    validateQuery(institutionReportQuerySchema),
    reports.institutionReport
  );
  router.get(
    "/institution/export.csv",
    authorize(INSTITUTION_ADMIN),
    validateQuery(institutionReportQuerySchema),
    reports.institutionReportCsv
  );

  router.get(
    "/platform",
    authorize(SUPER_ADMIN),
    validateQuery(platformReportQuerySchema),
    reports.platformReport
  );
  router.get(
    "/platform/export.csv",
    authorize(SUPER_ADMIN),
    validateQuery(platformReportQuerySchema),
    reports.platformReportCsv
  );

  return router;
};

export default createReportRouter;
