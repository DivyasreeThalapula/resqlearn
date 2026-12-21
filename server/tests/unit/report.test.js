import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildClassReportCsv,
  buildInstitutionReportCsv,
  buildPlatformReportCsv,
} from "../../src/modules/reports/report.csv.js";
import {
  dateRangeQuerySchema,
  reportFilterQuerySchema,
} from "../../src/modules/reports/report.schemas.js";

describe("report schemas date order validation", () => {
  it("accepts valid date ranges where from <= to", () => {
    const res1 = dateRangeQuerySchema.safeParse({
      from: "2026-01-01",
      to: "2026-12-31",
    });
    assert.equal(res1.success, true);

    const res2 = reportFilterQuerySchema.safeParse({
      from: "2026-06-15",
      to: "2026-06-15",
    });
    assert.equal(res2.success, true);
  });

  it("rejects date ranges where from > to", () => {
    const res1 = dateRangeQuerySchema.safeParse({
      from: "2026-12-31",
      to: "2026-01-01",
    });
    assert.equal(res1.success, false);

    const res2 = reportFilterQuerySchema.safeParse({
      from: "2026-12-31",
      to: "2026-01-01",
    });
    assert.equal(res2.success, false);
  });
});

describe("report CSV builders", () => {
  const sampleSummary = {
    totalStudents: 42,
    totalTeachers: 5,
    totalClasses: 3,
    modules: { avgCompletionPercentage: 75.5, completedCount: 20 },
    quizzes: { completedAttempts: 30, avgPercentage: 82.3, passRatePercentage: 90 },
    simulations: { completedRuns: 15, outcomes: { safe: 10, partial: 3, unsafe: 2 } },
  };

  it("builds institution CSV without teacher/class platform totals", () => {
    const csv = buildInstitutionReportCsv(sampleSummary);
    assert.ok(csv.includes("totalStudents,42"));
    assert.ok(!csv.includes("totalTeachers"));
    assert.ok(!csv.includes("totalClasses"));
  });

  it("builds platform CSV with totalStudents, totalTeachers, and totalClasses", () => {
    const csv = buildPlatformReportCsv(sampleSummary);
    assert.ok(csv.includes("totalStudents,42"));
    assert.ok(csv.includes("totalTeachers,5"));
    assert.ok(csv.includes("totalClasses,3"));
  });

  it("builds class CSV with per-student rows", () => {
    const csv = buildClassReportCsv({
      students: [
        {
          name: "Aarav Sharma",
          email: "aarav@school.edu",
          modules: { avgCompletionPercentage: 80, completedCount: 2 },
          quizzes: { completedAttempts: 3, avgPercentage: 85, passRatePercentage: 100 },
          simulations: { completedRuns: 1, outcomes: { safe: 1, partial: 0, unsafe: 0 } },
          lastActiveAt: "2026-12-01T10:00:00.000Z",
        },
      ],
    });
    assert.ok(csv.includes("studentName,studentEmail"));
    assert.ok(csv.includes("Aarav Sharma,aarav@school.edu"));
  });
});
