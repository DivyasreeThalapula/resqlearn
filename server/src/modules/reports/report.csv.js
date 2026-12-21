const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;
const NEEDS_QUOTE_REGEX = /[",\n\r]/;

export const escapeCsvCell = (value) => {
  let str = value === null || value === undefined ? "" : String(value);
  if (FORMULA_PREFIX_REGEX.test(str)) {
    str = `'${str}`;
  }
  if (NEEDS_QUOTE_REGEX.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const toCsvDocument = (headers, rows) => {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return `${lines.join("\n")}\n`;
};

export const buildTeacherClassCsv = (report) => {
  const headers = [
    "classId",
    "className",
    "academicYear",
    "studentId",
    "studentName",
    "modulesStarted",
    "modulesCompleted",
    "moduleCompletionRatePct",
    "avgModuleCompletionPct",
    "quizAttempts",
    "quizAvgPct",
    "quizPassRatePct",
    "simulationRunsStarted",
    "simulationRunsCompleted",
    "simulationRunsInProgress",
    "simulationAvgScorePct",
    "lastActiveAt",
  ];
  const rows = report.students.map((s) => [
    report.class.id,
    report.class.name,
    report.class.academicYear,
    s.studentId,
    s.name,
    s.modulesStarted,
    s.modulesCompleted,
    s.moduleCompletionRatePct,
    s.avgModuleCompletionPct,
    s.quizAttempts,
    s.quizAvgPct ?? "",
    s.quizPassRatePct ?? "",
    s.simulationRunsStarted,
    s.simulationRunsCompleted,
    s.simulationRunsInProgress,
    s.simulationAvgScorePct ?? "",
    s.lastActiveAt ? new Date(s.lastActiveAt).toISOString() : "",
  ]);
  return toCsvDocument(headers, rows);
};

export const buildInstitutionReportCsv = (report) => {
  const headers = [
    "classId",
    "className",
    "gradeOrYear",
    "academicYear",
    "status",
    "studentCount",
    "teacherCount",
    "modulesStarted",
    "modulesCompleted",
    "moduleCompletionRatePct",
    "quizAttempts",
    "quizAvgPct",
    "quizPassRatePct",
    "simulationRunsStarted",
    "simulationRunsCompleted",
    "simulationRunsInProgress",
    "simulationCompletionRatePct",
    "simulationAvgScorePct",
  ];
  const rows = report.classes.map((c) => [
    c.id,
    c.name,
    c.gradeOrYear,
    c.academicYear,
    c.status,
    c.studentCount,
    c.teacherCount,
    c.modulesStarted,
    c.modulesCompleted,
    c.moduleCompletionRatePct,
    c.quizAttempts,
    c.quizAvgPct ?? "",
    c.quizPassRatePct ?? "",
    c.simulationRunsStarted,
    c.simulationRunsCompleted,
    c.simulationRunsInProgress,
    c.simulationCompletionRatePct,
    c.simulationAvgScorePct ?? "",
  ]);
  return toCsvDocument(headers, rows);
};

export const buildPlatformReportCsv = (report) => {
  const headers = ["metric", "value"];
  const rows = [
    ["institutionsTotal", report.totals.institutionsTotal],
    ["institutionsActive", report.totals.institutionsActive],
    ["teachersTotal", report.totals.teachersTotal],
    ["studentsTotal", report.totals.studentsTotal],
    ["classesTotal", report.totals.classesTotal],
    ["classesActive", report.totals.classesActive],
    ["modulesTotal", report.totals.modulesTotal],
    ["progressRecordsInRange", report.activity.progressRecords],
    ["quizAttemptsInRange", report.activity.quizAttempts],
    ["simulationRunsStartedInRange", report.activity.simulationRunsStarted],
    ["simulationRunsCompletedInRange", report.activity.simulationRunsCompleted],
    ["simulationRunsInProgressInRange", report.activity.simulationRunsInProgress],
  ];
  return toCsvDocument(headers, rows);
};
