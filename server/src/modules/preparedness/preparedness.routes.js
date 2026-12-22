import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { ROLES } from "../users/user.roles.js";
import * as ctrl from "./preparedness.controller.js";
import {
  actionParamsSchema,
  addClassNoteSchema,
  assessmentParamsSchema,
  createAssessmentSchema,
  createDrillSchema,
  drillParamsSchema,
  listDrillsQuerySchema,
  recordDrillResultSchema,
  updateAssessmentItemSchema,
  updateEmergencyInfoSchema,
  updateFollowUpSchema,
  upsertTemplateSchema,
} from "./preparedness.schemas.js";

const { SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER, STUDENT } = ROLES;

export const createPreparednessRouter = () => {
  const router = Router();
  router.use(authenticate);

  // Drills
  router.get("/drills", authorize(SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER), validateQuery(listDrillsQuerySchema), ctrl.listDrills);
  router.get("/drills/export.csv", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), ctrl.exportDrillsCsv);
  router.get("/drills/follow-ups/open", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), ctrl.openFollowUps);
  router.post("/drills", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), validateBody(createDrillSchema), ctrl.createDrill);
  router.post("/drills/:drillId/results", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), validateParams(drillParamsSchema), validateBody(recordDrillResultSchema), ctrl.recordDrillResult);
  router.patch("/drills/:drillId/follow-ups/:actionId", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), validateParams(actionParamsSchema), validateBody(updateFollowUpSchema), ctrl.updateFollowUp);
  router.post("/drills/:drillId/notes", authorize(TEACHER, INSTITUTION_ADMIN, SUPER_ADMIN), validateParams(drillParamsSchema), validateBody(addClassNoteSchema), ctrl.addClassNote);

  // Safety checklist
  router.get("/checklist/template", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), ctrl.getTemplate);
  router.put("/checklist/template", authorize(SUPER_ADMIN), validateBody(upsertTemplateSchema), ctrl.upsertTemplate);
  router.get("/checklist/assessments", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), ctrl.listAssessments);
  router.post("/checklist/assessments", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), validateBody(createAssessmentSchema), ctrl.createAssessment);
  router.patch("/checklist/assessments/:assessmentId/items", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), validateParams(assessmentParamsSchema), validateBody(updateAssessmentItemSchema), ctrl.updateAssessmentItem);

  // Emergency information (readable by every member of the institution)
  router.get("/emergency-info", authorize(SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER, STUDENT), ctrl.getEmergencyInfo);
  router.put("/emergency-info", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), validateBody(updateEmergencyInfoSchema), ctrl.updateEmergencyInfo);

  return router;
};
