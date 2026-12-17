import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { gradeAttempt, isExpired } from "../../src/modules/quizzes/quiz.grading.js";

// Three questions worth 1, 2 and 3 marks (total 6).
const q = (n, marks) => ({ question: `q${n}`, correctOption: `c${n}`, marks });
const questions = [q(1, 1), q(2, 2), q(3, 3)];

describe("quiz grading", () => {
  it("full marks when every answer is correct", () => {
    const result = gradeAttempt({ questions, answers: { q1: "c1", q2: "c2", q3: "c3" }, passingScore: 60 });
    assert.equal(result.scoreObtained, 6);
    assert.equal(result.totalMarks, 6);
    assert.equal(result.percentage, 100);
    assert.equal(result.passed, true);
  });

  it("zero when every answer is wrong or missing", () => {
    const result = gradeAttempt({ questions, answers: { q1: "wrong", q2: "wrong" }, passingScore: 60 });
    assert.equal(result.scoreObtained, 0);
    assert.equal(result.passed, false);
    assert.deepEqual(result.results.map((r) => r.isCorrect), [false, false, false]);
    assert.equal(result.results[2].selectedOption, null);
  });

  it("partial marks follow each question's weight", () => {
    const result = gradeAttempt({ questions, answers: { q3: "c3" }, passingScore: 60 });
    assert.equal(result.scoreObtained, 3);
    assert.equal(result.percentage, 50);
    assert.deepEqual(result.results.map((r) => r.marksAwarded), [0, 0, 3]);
  });

  it("passes exactly at the passing score and fails just below it", () => {
    assert.equal(gradeAttempt({ questions, answers: { q3: "c3" }, passingScore: 50 }).passed, true, "50% vs 50%");
    assert.equal(gradeAttempt({ questions, answers: { q3: "c3" }, passingScore: 51 }).passed, false, "50% vs 51%");
  });

  it("rounding never turns a fail into a pass", () => {
    const three = [q(1, 1), q(2, 1), q(3, 1)];
    const result = gradeAttempt({ questions: three, answers: { q1: "c1", q2: "c2" }, passingScore: 67 });
    assert.equal(result.percentage, 66.67);
    assert.equal(result.passed, false, "66.666…% is below 67%");
  });

  it("accepts answers as a Map and ignores answers to unknown questions", () => {
    const answers = new Map([["q1", "c1"], ["not-in-quiz", "x"]]);
    const result = gradeAttempt({ questions, answers, passingScore: 10 });
    assert.equal(result.scoreObtained, 1);
    assert.equal(result.results.length, 3);
  });

  it("a quiz without marks is 0% and not passed", () => {
    assert.deepEqual(
      { ...gradeAttempt({ questions: [], answers: {}, passingScore: 60 }), results: undefined },
      { results: undefined, scoreObtained: 0, totalMarks: 0, percentage: 0, passed: false }
    );
  });
});

describe("expiry uses server time", () => {
  it("no limit never expires; otherwise expires at expiresAt", () => {
    const now = new Date("2026-01-01T10:00:00Z");
    assert.equal(isExpired({ expiresAt: null }, now), false);
    assert.equal(isExpired({ expiresAt: new Date("2026-01-01T10:00:01Z") }, now), false);
    assert.equal(isExpired({ expiresAt: new Date("2026-01-01T10:00:00Z") }, now), true);
    assert.equal(isExpired({ expiresAt: new Date("2026-01-01T09:59:59Z") }, now), true);
  });
});
