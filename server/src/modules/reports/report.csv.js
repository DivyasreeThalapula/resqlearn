const escapeCsvCell = (value) => {
  const str = String(value ?? "");
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

const toCsv = (headers, rows) => {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(",")),
  ];
  return `${lines.join("\n")}\n`;
};

export const buildClassReportCsv = (report) => {
  const headers = [
    "studentName",
    "studentEmail",
    "avgModuleCompletionPct",
    "modulesCompleted",
    "quizAttempts",
    "avgQuizPct",
    "quizPassRatePct",
    "simulationRuns",
    "simSafe",
    "simPartial",
    "simUnsafe",
    "lastActiveAt",
  ];

  const rows = report.students.map((s) => ({
    studentName: s.name,
    studentEmail: s.email,
    avgModuleCompletionPct: s.modules.avgCompletionPercentage,
    modulesCompleted: s.modules.completedCount,
    quizAttempts: s.quizzes.completedAttempts,
    avgQuizPct: s.quizzes.avgPercentage,
    quizPassRatePct: s.quizzes.passRatePercentage,
    simulationRuns: s.simulations.completedRuns,
    simSafe: s.simulations.outcomes.safe,
    simPartial: s.simulations.outcomes.partial,
    simUnsafe: s.simulations.outcomes.unsafe,
    lastActiveAt: s.lastActiveAt ? new Date(s.lastActiveAt).toISOString() : "",
  }));

  return toCsv(headers, rows);
};

export const buildInstitutionReportCsv = (report) => {
  const headers = ["metric", "value"];

  const rows = [
    { metric: "totalStudents", value: report.totalStudents },
    { metric: "avgModuleCompletionPct", value: report.modules.avgCompletionPercentage },
    { metric: "modulesCompleted", value: report.modules.completedCount },
    { metric: "quizAttemptsCompleted", value: report.quizzes.completedAttempts },
    { metric: "avgQuizPct", value: report.quizzes.avgPercentage },
    { metric: "quizPassRatePct", value: report.quizzes.passRatePercentage },
    { metric: "simulationRunsCompleted", value: report.simulations.completedRuns },
    { metric: "simSafe", value: report.simulations.outcomes.safe },
    { metric: "simPartial", value: report.simulations.outcomes.partial },
    { metric: "simUnsafe", value: report.simulations.outcomes.unsafe },
  ];

  return toCsv(headers, rows);
};

export const buildPlatformReportCsv = (report) => {
const headers = ["metric", "value"];

  const rows = [
    { metric: "totalStudents", value: report.totalStudents },
    { metric: "totalTeachers", value: report.totalTeachers },
    { metric: "totalClasses", value: report.totalClasses },
    { metric: "avgModuleCompletionPct", value: report.modules.avgCompletionPercentage },
    { metric: "modulesCompleted", value: report.modules.completedCount },
    { metric: "quizAttemptsCompleted", value: report.quizzes.completedAttempts },
    { metric: "avgQuizPct", value: report.quizzes.avgPercentage },
    { metric: "quizPassRatePct", value: report.quizzes.passRatePercentage },
    { metric: "simulationRunsCompleted", value: report.simulations.completedRuns },
    { metric: "simSafe", value: report.simulations.outcomes.safe },
    { metric: "simPartial", value: report.simulations.outcomes.partial },
    { metric: "simUnsafe", value: report.simulations.outcomes.unsafe },
  ];

  return toCsv(headers, rows);
};