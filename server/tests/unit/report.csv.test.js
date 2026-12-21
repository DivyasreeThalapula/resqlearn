import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildInstitutionReportCsv,
  buildPlatformReportCsv,
  buildTeacherClassCsv,
  escapeCsvCell,
} from "../../src/modules/reports/report.csv.js";

describe("report CSV helpers", () => {
  it("neutralizes formula injection and escapes commas, quotes and newlines", () => {
    assert.equal(escapeCsvCell("=SUM(A1)"), "'=SUM(A1)");
    assert.equal(escapeCsvCell("+cmd|'/C calc'!A0"), "'+cmd|'/C calc'!A0");
    assert.equal(escapeCsvCell("-1+2"), "'-1+2");
    assert.equal(escapeCsvCell("@SUM(1,2)"), `"'@SUM(1,2)"`);
    assert.equal(escapeCsvCell('A, "B"\nC'), '"A, ""B""\nC"');
  });

  it("builds teacher, institution and platform CSV documents", () => {
    const teacherCsv = buildTeacherClassCsv({
      class: { id: "c1", name: "8A", academicYear: "2026-2027" },
      students: [
        {
          studentId: "s1",
          name: "=Evil",
          modulesStarted: 2,
          modulesCompleted: 1,
          moduleCompletionRatePct: 50,
          avgModuleCompletionPct: 75,
          quizAttempts: 3,
          quizAvgPct: 80,
          quizPassRatePct: 66.7,
          simulationRunsStarted: 2,
          simulationRunsCompleted: 1,
          simulationRunsInProgress: 1,
          simulationAvgScorePct: 90,
          lastActiveAt: null,
        },
      ],
    });
    assert.ok(teacherCsv.includes("'=Evil"));

    const instCsv = buildInstitutionReportCsv({
      classes: [
        {
          id: "c1",
          name: "8A",
          gradeOrYear: "8",
          academicYear: "2026-2027",
          status: "active",
          studentCount: 10,
          teacherCount: 1,
          modulesStarted: 10,
          modulesCompleted: 5,
          moduleCompletionRatePct: 50,
          quizAttempts: 5,
          quizAvgPct: 80,
          quizPassRatePct: 80,
          simulationRunsStarted: 4,
          simulationRunsCompleted: 3,
          simulationRunsInProgress: 1,
          simulationCompletionRatePct: 75,
          simulationAvgScorePct: 85,
        },
      ],
    });
    assert.ok(instCsv.startsWith("classId,className,"));

    const platformCsv = buildPlatformReportCsv({
      totals: {
        institutionsTotal: 2,
        institutionsActive: 2,
        teachersTotal: 4,
        studentsTotal: 50,
        classesTotal: 5,
        classesActive: 4,
        modulesTotal: 15,
      },
      activity: {
        progressRecords: 10,
        quizAttempts: 20,
        simulationRunsStarted: 8,
        simulationRunsCompleted: 6,
        simulationRunsInProgress: 2,
      },
    });
    assert.ok(platformCsv.includes("simulationRunsInProgressInRange,2"));
  });
});
