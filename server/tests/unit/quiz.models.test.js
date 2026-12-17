import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Quiz from "../../src/modules/quizzes/quiz.model.js";
import QuizQuestion from "../../src/modules/quizzes/quizQuestion.model.js";
import { attemptAccessFilter } from "../../src/modules/quizzes/quiz.access.js";
import { toAttemptInProgress, toAttemptResult, toManagerQuestion } from "../../src/modules/quizzes/quiz.serializer.js";

const oid = () => new mongoose.Types.ObjectId();
const invalidPaths = async (doc) => {
  try {
    await doc.validate();
    return [];
  } catch (error) {
    return Object.keys(error.errors).sort();
  }
};

describe("Quiz ownership (model level)", () => {
  const base = { title: "Fire quiz", learningModule: oid(), createdBy: oid(), updatedBy: oid() };

  it("pairs scope and institution like learning modules do", async () => {
    assert.deepEqual(await invalidPaths(new Quiz({ ...base, scope: "global" })), []);
    assert.deepEqual(await invalidPaths(new Quiz({ ...base, scope: "global", institution: oid() })), ["institution"]);
    assert.deepEqual(await invalidPaths(new Quiz({ ...base, scope: "institution" })), ["institution"]);
    assert.deepEqual(await invalidPaths(new Quiz({ ...base, scope: "institution", institution: oid() })), []);
  });

  it("starts as a draft with default settings", async () => {
    const quiz = new Quiz({ ...base, scope: "global" });
    await quiz.validate();
    assert.equal(quiz.status, "draft");
    assert.equal(quiz.passingScore, 60);
    assert.equal(quiz.maxAttempts, 3);
    assert.equal(quiz.timeLimitMinutes, null);
    assert.deepEqual([quiz.totalMarks, quiz.questionCount], [0, 0]);
  });
});

describe("QuizQuestion model", () => {
  const options = () => ["A", "B", "C", "D"].map((text) => ({ _id: oid(), text }));
  const make = (overrides = {}) => {
    const opts = overrides.options ?? options();
    return new QuizQuestion({
      quiz: oid(),
      text: "Which is correct?",
      options: opts,
      correctOption: opts[0]?._id ?? oid(),
      explanation: "Because.",
      order: 1,
      ...overrides,
    });
  };

  it("needs exactly four different options and a correct answer among them", async () => {
    assert.deepEqual(await invalidPaths(make()), []);
    assert.deepEqual(await invalidPaths(make({ options: options().slice(0, 3) })), ["options"]);
    const dup = [{ _id: oid(), text: "Same" }, { _id: oid(), text: "same" }, { _id: oid(), text: "C" }, { _id: oid(), text: "D" }];
    assert.deepEqual(await invalidPaths(make({ options: dup })), ["options"]);
    assert.deepEqual(await invalidPaths(make({ correctOption: oid() })), ["correctOption"]);
  });

  it("never includes the correct answer in its JSON", () => {
    assert.equal(make().toJSON().correctOption, undefined);
  });

  it("the manager view includes the correct answer and its index", () => {
    const question = make();
    const view = toManagerQuestion(question);
    assert.equal(view.correctOptionId, String(question.correctOption));
    assert.equal(view.correctOptionIndex, 0);
  });
});

describe("attempt views", () => {
  const correct = oid();
  const wrong = oid();
  const attempt = {
    _id: oid(),
    quiz: oid(),
    attemptNumber: 1,
    status: "in_progress",
    startedAt: new Date(),
    expiresAt: null,
    submittedAt: null,
    passingScore: 60,
    totalMarks: 2,
    scoreObtained: null,
    percentage: null,
    passed: null,
    answers: new Map([["q1", wrong]]),
    questions: [
      {
        question: "q1",
        text: "Pick one",
        options: [{ _id: correct, text: "Right" }, { _id: wrong, text: "Wrong" }, { _id: oid(), text: "C" }, { _id: oid(), text: "D" }],
        correctOption: correct,
        explanation: "SECRET-EXPLANATION",
        marks: 2,
        order: 1,
      },
    ],
  };

  it("an attempt in progress never contains answers, explanations or scoring", () => {
    const json = JSON.stringify(toAttemptInProgress(attempt));
    for (const secret of ["correctOption", "SECRET-EXPLANATION", "explanation", "isCorrect", "marksAwarded", "scoreObtained"]) {
      assert.equal(json.includes(secret), false, secret);
    }
    assert.deepEqual(toAttemptInProgress(attempt).answers, { q1: String(wrong) });
  });

  it("a finished attempt shows the given answer, the correct one and the explanation", () => {
    const view = toAttemptResult({ ...attempt, status: "submitted", scoreObtained: 0, percentage: 0, passed: false });
    assert.equal(view.questions[0].selectedOptionId, String(wrong));
    assert.equal(view.questions[0].correctOptionId, String(correct));
    assert.equal(view.questions[0].isCorrect, false);
    assert.equal(view.questions[0].explanation, "SECRET-EXPLANATION");
  });
});

describe("who can see attempts", () => {
  const institution = oid();
  const user = oid();

  it("learners see their own, institution admins their institution's, super admins all", () => {
    assert.deepEqual(attemptAccessFilter({ role: "student", _id: user, institution }), { user });
    assert.deepEqual(attemptAccessFilter({ role: "teacher", _id: user, institution }), { user });
    assert.deepEqual(attemptAccessFilter({ role: "institution_admin", _id: user, institution }), { institution });
    assert.deepEqual(attemptAccessFilter({ role: "super_admin", _id: user }), {});
  });
});
