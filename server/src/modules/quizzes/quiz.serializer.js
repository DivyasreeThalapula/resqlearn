import { canManageModule } from "../learning/learning.access.js";
import { DEFAULT_LANGUAGE } from "../../config/languages.js";
import { serializeGovernance } from "../review/review.service.js";
import { gradeAttempt } from "./quiz.grading.js";

const id = (value) => (value ? String(value._id ?? value) : null);

export const toPublicQuiz = (quiz, user, extras = {}) => ({
  id: String(quiz._id),
  title: quiz.title,
  description: quiz.description ?? null,
  language: quiz.language ?? DEFAULT_LANGUAGE,
  learningModule: id(quiz.learningModule),
  scope: quiz.scope,
  institution: id(quiz.institution),
  status: quiz.status,
  publishedAt: quiz.publishedAt ?? null,
  timeLimitMinutes: quiz.timeLimitMinutes ?? null,
  passingScore: quiz.passingScore,
  maxAttempts: quiz.maxAttempts,
  totalMarks: quiz.totalMarks,
  questionCount: quiz.questionCount,
  createdAt: quiz.createdAt,
  updatedAt: quiz.updatedAt,
  canManage: canManageModule(user, quiz),
  ...serializeGovernance(quiz, user),
  ...extras,
});

const options = (list) => list.map((option) => ({ id: String(option._id), text: option.text }));

/** Managers only: includes the correct answer. */
export const toManagerQuestion = (question) => {
  const correctOptionId = String(question.correctOption);
  return {
    id: String(question._id),
    text: question.text,
    options: options(question.options),
    correctOptionId,
    correctOptionIndex: question.options.findIndex((o) => String(o._id) === correctOptionId),
    explanation: question.explanation,
    marks: question.marks,
    order: question.order,
  };
};

const answersObject = (answers) =>
  Object.fromEntries([...(answers instanceof Map ? answers : new Map(Object.entries(answers ?? {})))].map(([k, v]) => [k, String(v)]));

const attemptBase = (attempt) => ({
  id: String(attempt._id),
  quiz: id(attempt.quiz),
  attemptNumber: attempt.attemptNumber,
  status: attempt.status,
  startedAt: attempt.startedAt,
  expiresAt: attempt.expiresAt ?? null,
  submittedAt: attempt.submittedAt ?? null,
  timeLimitMinutes: attempt.timeLimitMinutes ?? null,
  passingScore: attempt.passingScore,
  totalMarks: attempt.totalMarks,
  questionCount: attempt.questions.length,
});

/**
 * An attempt still in progress. Deliberately built field by field: no correct
 * answers, explanations or scoring data. `serverNow` lets the browser's
 * countdown match the server's clock.
 */
export const toAttemptInProgress = (attempt) => ({
  ...attemptBase(attempt),
  serverNow: new Date(),
  answers: answersObject(attempt.answers),
  questions: [...attempt.questions]
    .sort((a, b) => a.order - b.order)
    .map((q) => ({ id: String(q.question), text: q.text, options: options(q.options), marks: q.marks })),
});

/** A finished attempt: score, pass/fail, and for every question the answer given, the correct one and why. */
export const toAttemptResult = (attempt) => {
  const grade = gradeAttempt(attempt);
  const byQuestion = new Map(grade.results.map((r) => [String(r.question), r]));
  const answersMap =
    attempt.answers instanceof Map
      ? attempt.answers
      : new Map(Object.entries(attempt.answers ?? {}));

  return {
    ...attemptBase(attempt),
    scoreObtained: attempt.scoreObtained,
    percentage: attempt.percentage,
    passed: attempt.passed,
    questions: [...attempt.questions]
      .sort((a, b) => a.order - b.order)
      .map((q) => {
        const key = String(q.question);
        const result = byQuestion.get(key);
        const rawAnswer = answersMap.get(key);
        const selectedOptionId = Array.isArray(rawAnswer)
          ? rawAnswer.map(String)
          : rawAnswer
            ? String(rawAnswer)
            : null;
        const correctOptionId = q.correctOption ? String(q.correctOption) : null;

        return {
          id: key,
          text: q.text,
          options: options(q.options),
          marks: q.marks,
          selectedOptionId,
          correctOptionId,
          isCorrect: result?.isCorrect ?? false,
          marksAwarded: result?.marksAwarded ?? 0,
          explanation: q.explanation,
        };
      }),
  };
};


/** One line in a history or results list (no questions). */
export const toAttemptSummary = (attempt, { quizTitle, learner } = {}) => ({
  id: String(attempt._id),
  quiz: id(attempt.quiz),
  ...(quizTitle !== undefined && { quizTitle }),
  ...(learner && { learner }),
  attemptNumber: attempt.attemptNumber,
  status: attempt.status,
  scoreObtained: attempt.scoreObtained,
  totalMarks: attempt.totalMarks,
  percentage: attempt.percentage,
  passed: attempt.passed,
  startedAt: attempt.startedAt,
  expiresAt: attempt.expiresAt ?? null,
  submittedAt: attempt.submittedAt,
});
