import { getCsvTemplate } from "./class.csv.js";
import * as classService from "./class.service.js";

export const createClass = async (req, res) => {
  const cls = await classService.createClass(req.institution._id, req.validated.body);
  res.status(201).json({ success: true, data: cls });
};

export const listClasses = async (req, res) => {
  const classes = await classService.listClasses(
    req.institution._id,
    req.user,
    req.validated.query
  );
  res.status(200).json({ success: true, data: classes });
};

export const getClass = async (req, res) => {
  const cls = await classService.getClassById(
    req.institution._id,
    req.validated.params.classId,
    req.user
  );
  res.status(200).json({ success: true, data: cls });
};

export const updateClass = async (req, res) => {
  const cls = await classService.updateClass(
    req.institution._id,
    req.validated.params.classId,
    req.validated.body
  );
  res.status(200).json({ success: true, data: cls });
};

export const archiveClass = async (req, res) => {
  const cls = await classService.archiveClass(
    req.institution._id,
    req.validated.params.classId
  );
  res.status(200).json({ success: true, data: cls });
};

export const moveStudent = async (req, res) => {
  const result = await classService.moveStudent(
    req.institution._id,
    req.validated.params.classId,
    req.validated.body
  );
  res.status(200).json({ success: true, data: result });
};

// ---------------- CSV Import ----------------

export const downloadCsvTemplate = (req, res) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="class-import-template.csv"');
  res.status(200).send(getCsvTemplate());
};

export const previewCsvImport = async (req, res) => {
  const result = await classService.previewCsvImport(req.institution._id, req.validated.body.csv);
  res.status(200).json({ success: true, data: result });
};

export const commitCsvImport = async (req, res) => {
  const result = await classService.commitCsvImport(req.institution._id, req.validated.body.csv);
  res.status(201).json({ success: true, data: result });
};

// ---------------- Join Codes & Requests ----------------

export const createJoinCode = async (req, res) => {
  const joinCode = await classService.createJoinCode(
    req.institution._id,
    req.validated.params.classId,
    req.user._id,
    req.validated.body
  );
  res.status(201).json({ success: true, data: joinCode });
};

export const joinWithCode = async (req, res) => {
  const request = await classService.requestToJoinWithCode(req.user, req.validated.body.code);
  res.status(201).json({ success: true, data: request });
};

export const listJoinRequests = async (req, res) => {
  const requests = await classService.listJoinRequests(
    req.institution._id,
    req.validated.query
  );
  res.status(200).json({ success: true, data: requests });
};

export const approveJoinRequest = async (req, res) => {
  const request = await classService.approveJoinRequest(
    req.institution._id,
    req.validated.params.requestId,
    req.user._id
  );
  res.status(200).json({ success: true, data: request });
};
