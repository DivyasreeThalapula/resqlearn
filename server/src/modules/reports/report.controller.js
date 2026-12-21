import {
  buildClassReportCsv,
  buildInstitutionReportCsv,
  buildPlatformReportCsv,
} from "./report.csv.js";
import * as reportService from "./report.service.js";

export const getClassReport = async (req, res) => {
  const { from, to, format } = req.validated.query;
  const report = await reportService.getClassSummaryReport(
    req.institution._id,
    req.validated.params.classId,
    req.user,
    { from, to }
  );

  if (format === "csv") {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="class-report-${report.class.id}.csv"`);
    return res.status(200).send(buildClassReportCsv(report));
  }

  return res.status(200).json({ success: true, data: report });
};

export const getStudentReport = async (req, res) => {
  const report = await reportService.getStudentDetailReport(
    req.institution._id,
    req.validated.params.studentId,
    req.user
  );
  res.status(200).json({ success: true, data: report });
};

export const getInstitutionReport = async (req, res) => {
  const { classId, from, to, format } = req.validated.query;
  const report = await reportService.getInstitutionReport(req.institution._id, {
    classId,
    from,
    to,
  });

  if (format === "csv") {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="institution-report.csv"');
    return res.status(200).send(buildInstitutionReportCsv(report));
  }

  return res.status(200).json({ success: true, data: report });
};

export const getPlatformReport = async (req, res) => {
  const { from, to, format } = req.validated.query;
  const report = await reportService.getPlatformReport({ from, to });

  if (format === "csv") {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="platform-report.csv"');
    return res.status(200).send(buildPlatformReportCsv(report));
  }

  return res.status(200).json({ success: true, data: report });
};
