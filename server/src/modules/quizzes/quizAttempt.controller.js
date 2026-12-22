import { ATTEMPT_STATUSES } from "./quiz.constants.js";
import { toAttemptInProgress, toAttemptResult, toAttemptSummary } from "./quiz.serializer.js";
import {
  assertAttemptQuizAccessible,
  findAccessibleAttempt,
  findOwnAttempt,
  grantExtraTime as grantExtraTimeService,
  listMyAttempts,
  listQuizResults,
  saveAnswer,
  startAttempt,
  submitAttempt,
} from "./quizAttempt.service.js";

/** In progress → questions without answers; finished → full result. */
const view = (attempt) =>
  attempt.status === ATTEMPT_STATUSES.IN_PROGRESS ? toAttemptInProgress(attempt) : toAttemptResult(attempt);

export const start = async (req, res) => {
  const { attempt, resumed } = await startAttempt(req.user, req.quiz);
  res.status(resumed ? 200 : 201).json({
    success: true,
    message: resumed ? "Continuing your attempt" : "Attempt started",
    attempt: toAttemptInProgress(attempt),
  });
};

export const myAttemptsForQuiz = async (req, res) => {
  const { items, pagination } = await listMyAttempts(req.user, { page: 1, limit: 50, quiz: req.quiz._id });
  res.status(200).json({ success: true, attempts: items.map((a) => toAttemptSummary(a)), pagination });
};

export const myAttempts = async (req, res) => {
  const { items, pagination, titles } = await listMyAttempts(req.user, req.validated.query);
  res.status(200).json({
    success: true,
    attempts: items.map((a) => toAttemptSummary(a, { quizTitle: titles[String(a.quiz)] ?? null })),
    pagination,
  });
};

export const results = async (req, res) => {
  const { items, pagination, learners } = await listQuizResults(req.user, req.quiz, req.validated.query);
  res.status(200).json({
    success: true,
    attempts: items.map((a) => toAttemptSummary(a, { learner: learners[String(a.user)] ?? null })),
    pagination,
  });
};

export const getOne = async (req, res) => {
  const attempt = await findAccessibleAttempt(req.user, req.validated.params.attemptId);
  res.status(200).json({ success: true, attempt: view(attempt) });
};

export const answer = async (req, res) => {
  const attempt = await findOwnAttempt(req.user, req.validated.params.attemptId);
  await assertAttemptQuizAccessible(req.user, attempt);
  const saved = await saveAnswer(req.user, attempt, req.body);
  res.status(200).json({ success: true, message: "Answer saved", answers: toAttemptInProgress(saved).answers });
};

export const submit = async (req, res) => {
  const attempt = await findOwnAttempt(req.user, req.validated.params.attemptId);
  await assertAttemptQuizAccessible(req.user, attempt);
  const finished = await submitAttempt(attempt);
  res.status(200).json({
    success: true,
    message: finished.status === ATTEMPT_STATUSES.EXPIRED ? "Time was up: your saved answers were marked" : "Quiz submitted",
    attempt: toAttemptResult(finished),
  });
};

export const grantExtraTime = async (req, res) => {
  const attempt = await grantExtraTimeService(req.user, req.validated.params.attemptId, req.validated.body);
  res.status(200).json({
    success: true,
    message: `Granted ${req.validated.body.minutes} extra minutes`,
    attempt: toAttemptInProgress(attempt),
  });
};
