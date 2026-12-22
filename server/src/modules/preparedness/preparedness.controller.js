import { drillsToCsv } from "./preparedness.csv.js";
import * as service from "./preparedness.service.js";

export const createDrill = async (req, res) => {
  const drill = await service.createDrill(req.user, req.validated.body);
  res.status(201).json({ success: true, drill });
};

export const listDrills = async (req, res) => {
  const { items, pagination } = await service.listDrills(req.user, req.validated.query);
  res.status(200).json({ success: true, drills: items, pagination });
};

export const exportDrillsCsv = async (req, res) => {
  const { items } = await service.listDrills(req.user, { page: 1, limit: 500, institutionId: req.query.institutionId });
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="drills-history.csv"');
  res.status(200).send(drillsToCsv(items));
};

export const recordDrillResult = async (req, res) => {
  const drill = await service.recordDrillResult(req.user, req.validated.params.drillId, req.validated.body);
  res.status(200).json({ success: true, drill });
};

export const updateFollowUp = async (req, res) => {
  const { drillId, actionId } = req.validated.params;
  const drill = await service.updateFollowUpStatus(req.user, drillId, actionId, req.validated.body.status);
  res.status(200).json({ success: true, drill });
};

export const addClassNote = async (req, res) => {
  const drill = await service.addClassNote(req.user, req.validated.params.drillId, req.validated.body);
  res.status(201).json({ success: true, drill });
};

export const openFollowUps = async (req, res) => {
  const items = await service.getOpenFollowUps(req.user, req.query.institutionId);
  res.status(200).json({ success: true, items });
};

export const getTemplate = async (req, res) => {
  const template = await service.getActiveTemplate();
  res.status(200).json({ success: true, template });
};

export const upsertTemplate = async (req, res) => {
  const template = await service.upsertTemplate(req.user, req.validated.body);
  res.status(201).json({ success: true, template });
};

export const createAssessment = async (req, res) => {
  const assessment = await service.createAssessment(req.user, req.validated.body);
  res.status(201).json({ success: true, assessment });
};

export const listAssessments = async (req, res) => {
  const assessments = await service.listAssessments(req.user, req.query.institutionId);
  res.status(200).json({ success: true, assessments });
};

export const updateAssessmentItem = async (req, res) => {
  const assessment = await service.updateAssessmentItem(req.user, req.validated.params.assessmentId, req.validated.body);
  res.status(200).json({ success: true, assessment });
};

export const getEmergencyInfo = async (req, res) => {
  const emergencyInfo = await service.getEmergencyInfo(req.user, req.query.institutionId);
  res.status(200).json({ success: true, emergencyInfo });
};

export const updateEmergencyInfo = async (req, res) => {
  const emergencyInfo = await service.updateEmergencyInfo(req.user, req.validated.body);
  res.status(200).json({ success: true, emergencyInfo });
};
