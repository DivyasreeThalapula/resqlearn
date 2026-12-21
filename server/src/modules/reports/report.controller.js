import {
  buildInstitutionReportCsv,
  buildPlatformReportCsv,
  buildTeacherClassCsv,
} from "./report.csv.js";
import {
  getInstitutionReport,
  getPlatformReport,
  getTeacherClassReport,
  getTeacherClassesOverview,
  getTeacherStudentDetail,
} from "./report.service.js";

const sendCsv = (res, filename, csv) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(200).send(csv);
};

const getQuery = (req) => req.validated?.query ?? req.query;
const getParams = (req) => req.validated?.params ?? req.params;

export const listTeacherClasses = async (req, res, next) => {
  try {
    const data = await getTeacherClassesOverview(req.user, getQuery(req));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const teacherClassReport = async (req, res, next) => {
  try {
    const { classId } = getParams(req);
    const data = await getTeacherClassReport(req.user, classId, getQuery(req));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const teacherClassReportCsv = async (req, res, next) => {
  try {
    const { classId } = getParams(req);
    const data = await getTeacherClassReport(req.user, classId, {
      ...getQuery(req),
      page: 1,
      limit: 10_000,
    });
    sendCsv(res, `class-${classId}-report.csv`, buildTeacherClassCsv(data));
  } catch (err) {
    next(err);
  }
};

export const teacherStudentDetail = async (req, res, next) => {
  try {
    const { classId, studentId } = getParams(req);
    const data = await getTeacherStudentDetail(req.user, classId, studentId, getQuery(req));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const institutionReport = async (req, res, next) => {
  try {
    const data = await getInstitutionReport(req.user, getQuery(req));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const institutionReportCsv = async (req, res, next) => {
  try {
    const data = await getInstitutionReport(req.user, {
      ...getQuery(req),
      page: 1,
      limit: 10_000,
    });
    sendCsv(res, "institution-report.csv", buildInstitutionReportCsv(data));
  } catch (err) {
    next(err);
  }
};

export const platformReport = async (req, res, next) => {
  try {
    const data = await getPlatformReport(getQuery(req));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const platformReportCsv = async (req, res, next) => {
  try {
    const data = await getPlatformReport(getQuery(req));
    sendCsv(res, "platform-report.csv", buildPlatformReportCsv(data));
  } catch (err) {
    next(err);
  }
};
