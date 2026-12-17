import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createQuestionSchema,
  createQuizSchema,
  listQuizzesQuerySchema,
  reorderQuestionsSchema,
  saveAnswerSchema,
  submitAttemptSchema,
  updateQuestionSchema,
  updateQuizSchema,
} from "../../src/modules/quizzes/quiz.schemas.js";

const ID = "665f1c2b9a1d4e0012345678";
const quiz = { learningModule: ID, title: "  Earthquake   check ", passingScore: 70, maxAttempts: 2, timeLimitMinutes: 15 };
const question = {
  text: "What should you do first during an earthquake?",
  options: ["Run outside", "Drop, cover and hold on", "Use the lift", "Stand by a window"],
  correctOptionIndex: 1,
  explanation: "Dropping and covering protects you from falling objects.",
};
const fields = (result) => result.error.issues.map((i) => i.path.join(".") || i.keys?.join(","));

describe("quiz schemas", () => {
  it("accepts a valid quiz and normalises the title", () => {
    const result = createQuizSchema.safeParse(quiz);
    assert.equal(result.success, true);
    assert.equal(result.data.title, "Earthquake check");
  });

  for (const [field, value] of [
    ["passingScore", 0],
    ["passingScore", 101],
    ["maxAttempts", 0],
    ["maxAttempts", 21],
    ["timeLimitMinutes", 2.5],
    ["timeLimitMinutes", 0],
    ["learningModule", "nope"],
    ["title", "ab"],
  ]) {
    it(`rejects ${field} = ${value}`, () => {
      assert.deepEqual(fields(createQuizSchema.safeParse({ ...quiz, [field]: value })), [field]);
    });
  }

  it("never accepts ownership, status or computed totals", () => {
    for (const extra of [{ scope: "global" }, { institution: ID }, { status: "published" }, { totalMarks: 99 }, { questionCount: 1 }]) {
      assert.equal(createQuizSchema.safeParse({ ...quiz, ...extra }).success, false, Object.keys(extra)[0]);
    }
    assert.equal(updateQuizSchema.safeParse({ learningModule: ID }).success, false, "can't move a quiz");
  });

  it("allows removing the time limit with null", () => {
    assert.equal(updateQuizSchema.safeParse({ timeLimitMinutes: null }).data.timeLimitMinutes, null);
    assert.equal(updateQuizSchema.safeParse({}).success, false);
  });

  it("list query has defaults and rejects unknown filters", () => {
    assert.deepEqual(listQuizzesQuerySchema.parse({}), { page: 1, limit: 12, status: "all" });
    assert.equal(listQuizzesQuerySchema.safeParse({ module: "x" }).success, false);
    assert.equal(listQuizzesQuerySchema.safeParse({ sort: "title" }).success, false);
  });
});

describe("question schemas", () => {
  it("accepts exactly four different options and one correct index (marks default to 1)", () => {
    const result = createQuestionSchema.safeParse(question);
    assert.equal(result.success, true);
    assert.equal(result.data.marks, 1);
  });

  for (const [label, change, field] of [
    ["three options", { options: ["a", "b", "c"] }, "options"],
    ["five options", { options: ["a", "b", "c", "d", "e"] }, "options"],
    ["repeated options", { options: ["Yes", "yes", "No", "Maybe"] }, "options"],
    ["an empty option", { options: ["a", " ", "c", "d"] }, "options.1"],
    ["a correct index of 4", { correctOptionIndex: 4 }, "correctOptionIndex"],
    ["a missing correct answer", { correctOptionIndex: undefined }, "correctOptionIndex"],
    ["no explanation", { explanation: undefined }, "explanation"],
    ["fractional marks", { marks: 1.5 }, "marks"],
    ["zero marks", { marks: 0 }, "marks"],
  ]) {
    it(`rejects ${label}`, () => {
      assert.deepEqual(fields(createQuestionSchema.safeParse({ ...question, ...change })), [field]);
    });
  }

  it("never accepts a quiz, order or option IDs from the client", () => {
    for (const extra of [{ quiz: ID }, { order: 1 }, { correctOption: ID }]) {
      assert.equal(createQuestionSchema.safeParse({ ...question, ...extra }).success, false, Object.keys(extra)[0]);
    }
  });

  it("changing options also needs the correct index", () => {
    assert.equal(updateQuestionSchema.safeParse({ options: question.options }).success, false);
    assert.equal(updateQuestionSchema.safeParse({ options: question.options, correctOptionIndex: 0 }).success, true);
    assert.equal(updateQuestionSchema.safeParse({ correctOptionIndex: 2 }).success, true);
  });

  it("reordering needs unique IDs", () => {
    assert.equal(reorderQuestionsSchema.safeParse({ questionIds: [ID, ID] }).success, false);
  });
});

describe("attempt input", () => {
  it("an answer is only a question and an option (or null to clear)", () => {
    assert.equal(saveAnswerSchema.safeParse({ questionId: ID, optionId: ID }).success, true);
    assert.equal(saveAnswerSchema.safeParse({ questionId: ID, optionId: null }).success, true);
    for (const extra of [{ isCorrect: true }, { marks: 5 }, { score: 10 }]) {
      assert.equal(saveAnswerSchema.safeParse({ questionId: ID, optionId: ID, ...extra }).success, false);
    }
  });

  it("submitting accepts no data at all (no scores from the client)", () => {
    assert.equal(submitAttemptSchema.safeParse({}).success, true);
    assert.equal(submitAttemptSchema.safeParse({ score: 100 }).success, false);
    assert.equal(submitAttemptSchema.safeParse({ passed: true }).success, false);
  });
});
