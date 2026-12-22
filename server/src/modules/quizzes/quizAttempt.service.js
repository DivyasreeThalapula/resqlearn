import ApiError from "../../utils/ApiError.js";
import { paginate } from "../../utils/pagination.js";
import { issueCertificateIfEligible } from "../certificates/certificate.service.js";
import User from "../users/user.model.js";
import { ROLES } from "../users/user.roles.js";
import { attemptAccessFilter } from "./quiz.access.js";
import { ATTEMPT_STATUSES } from "./quiz.constants.js";
import { gradeAttempt, isExpired } from "./quiz.grading.js";
import Quiz from "./quiz.model.js";
import { findVisibleQuiz } from "./quiz.service.js";
import QuizAttempt from "./quizAttempt.model.js";
import QuizQuestion from "./quizQuestion.model.js";

const { IN_PROGRESS, SUBMITTED, EXPIRED } = ATTEMPT_STATUSES;
const MAX_FINALIZE_TRIES = 3;

const maybeIssueQuizCertificate = async (attempt) => {
  if (!attempt || attempt.status !== SUBMITTED || attempt.passed !== true) return;
  const quiz = await Quiz.findById(attempt.quiz).select("learningModule").lean();
  if (!quiz?.learningModule) return;
  await issueCertificateIfEligible(attempt.user, quiz.learningModule, attempt.institution ?? null);
};

/**
 * Marks an in-progress attempt and closes it, exactly once.
 *
 * The update only matches while the attempt is still in progress AND its
 * answers haven't changed since they were marked (`revision`). So:
 * - two simultaneous submissions: only one matches; the other gets null;
 * - an answer saved while marking: the revision differs, so it re-marks.
 * Returns the finished attempt, or null if someone else already finished it.
 */
export const finalizeAttempt = async (attempt, status, now = new Date()) => {
  let current = attempt;
  for (let i = 0; i < MAX_FINALIZE_TRIES; i += 1) {
    if (current.status !== IN_PROGRESS) return null;
    const grade = gradeAttempt(current);
    const finished = await QuizAttempt.findOneAndUpdate(
      { _id: current._id, status: IN_PROGRESS, revision: current.revision },
      {
        $set: {
          status,
          submittedAt: now,
          scoreObtained: grade.scoreObtained,
          totalMarks: grade.totalMarks,
          percentage: grade.percentage,
          passed: grade.passed,
        },
      },
      { returnDocument: "after" }
    );
    if (finished) {
      await maybeIssueQuizCertificate(finished);
      return finished;
    }
    current = await QuizAttempt.findById(current._id);
    if (!current) return null;
  }
  throw ApiError.conflict("Your answers were changing while submitting. Please try again.");
};

/** If the time limit has passed, closes the attempt as "expired" (marking answers saved in time). */
const closeIfExpired = async (attempt, now = new Date()) => {
  if (attempt.status !== IN_PROGRESS || !isExpired(attempt, now)) return attempt;
  return (await finalizeAttempt(attempt, EXPIRED, attempt.expiresAt)) ?? QuizAttempt.findById(attempt._id);
};

/** Closes any of this user's attempts whose time ran out (e.g. they closed the tab). */
const closeExpiredAttempts = async (filter) => {
  const stale = await QuizAttempt.find({ ...filter, status: IN_PROGRESS, expiresAt: { $ne: null, $lte: new Date() } });
  for (const attempt of stale) await closeIfExpired(attempt);
};

/** The logged-in user's own attempt (404 for anyone else's, even with a valid ID). */
export const findOwnAttempt = async (user, attemptId) => {
  const attempt = await QuizAttempt.findOne({ _id: attemptId, user: user._id });
  if (!attempt) throw ApiError.notFound("Attempt not found");
  return closeIfExpired(attempt);
};

/** For learners working on an attempt: the quiz must still be published and visible to them. */
export const assertAttemptQuizAccessible = (user, attempt) => findVisibleQuiz(user, attempt.quiz);

/**
 * Starts a new attempt, or returns the one already in progress.
 * Uses the quiz's current questions as a frozen snapshot.
 */
export const startAttempt = async (user, quiz) => {
  await closeExpiredAttempts({ quiz: quiz._id, user: user._id });

  const active = await QuizAttempt.findOne({ quiz: quiz._id, user: user._id, status: IN_PROGRESS });
  if (active) return { attempt: active, resumed: true };

  const used = await QuizAttempt.countDocuments({ quiz: quiz._id, user: user._id });
  if (used >= quiz.maxAttempts) {
    throw ApiError.conflict(`You have used all ${quiz.maxAttempts} attempts for this quiz`);
  }

  const questions = await QuizQuestion.find({ quiz: quiz._id }).select("+correctOption").sort({ order: 1, createdAt: 1 });
  if (questions.length === 0) throw ApiError.conflict("This quiz has no questions yet");

  const now = new Date();
  const snapshot = questions.map((q, index) => ({
    question: q._id,
    text: q.text,
    options: q.options.map((o) => ({ _id: o._id, text: o.text })),
    correctOption: q.correctOption,
    explanation: q.explanation,
    marks: q.marks,
    order: index + 1,
  }));

  try {
    const attempt = await QuizAttempt.create({
      quiz: quiz._id,
      user: user._id,
      institution: user.institution ?? null,
      attemptNumber: used + 1,
      questions: snapshot,
      passingScore: quiz.passingScore,
      timeLimitMinutes: quiz.timeLimitMinutes ?? null,
      totalMarks: snapshot.reduce((sum, q) => sum + q.marks, 0),
      startedAt: now,
      expiresAt: quiz.timeLimitMinutes ? new Date(now.getTime() + quiz.timeLimitMinutes * 60_000) : null,
    });
    return { attempt, resumed: false };
  } catch (error) {
    // Two "start" clicks at once: the unique indexes let only one through.
    if (error?.code !== 11000) throw error;
    const existing = await QuizAttempt.findOne({ quiz: quiz._id, user: user._id, status: IN_PROGRESS });
    if (existing) return { attempt: existing, resumed: true };
    throw ApiError.conflict("Your attempt couldn't be started. Please try again.");
  }
};

const timeUp = () => ApiError.conflict("Time is up for this attempt. Your saved answers have been submitted.");
const alreadyFinished = () => ApiError.conflict("This attempt has already been submitted");

/** Saves (or clears, with optionId null) one answer, atomically and only while the attempt is open. */
export const saveAnswer = async (user, attempt, { questionId, optionId }) => {
  if (attempt.status === EXPIRED) throw timeUp();
  if (attempt.status !== IN_PROGRESS) throw alreadyFinished();

  const question = attempt.questions.find((q) => String(q.question) === questionId);
  if (!question) throw ApiError.badRequest("This question isn't part of this attempt");
  if (optionId && !question.options.some((o) => String(o._id) === optionId)) {
    throw ApiError.badRequest("That option doesn't belong to this question");
  }

  const now = new Date();
  const path = `answers.${questionId}`;
  const update = optionId
    ? { $set: { [path]: optionId }, $inc: { revision: 1 } }
    : { $unset: { [path]: "" }, $inc: { revision: 1 } };

  // Matches only if still in progress and not past the time limit (server clock).
  const saved = await QuizAttempt.findOneAndUpdate(
    { _id: attempt._id, user: user._id, status: IN_PROGRESS, $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
    update,
    { returnDocument: "after" }
  );
  if (saved) return saved;

  const latest = await closeIfExpired(await QuizAttempt.findById(attempt._id));
  throw latest?.status === EXPIRED ? timeUp() : alreadyFinished();
};

/** Submits the attempt. Marks are always calculated here, from the saved answers. */
export const submitAttempt = async (attempt) => {
  if (attempt.status === EXPIRED) return attempt; // closed by the time limit already
  if (attempt.status !== IN_PROGRESS) throw alreadyFinished();
  const now = new Date();
  const finished = isExpired(attempt, now)
    ? await finalizeAttempt(attempt, EXPIRED, attempt.expiresAt)
    : await finalizeAttempt(attempt, SUBMITTED, now);
  if (!finished) throw alreadyFinished();
  await maybeIssueQuizCertificate(finished);
  return finished;
};

/** Grants extra time on an in-progress timed attempt, scoped by role and institution. */
export const grantExtraTime = async (adminUser, attemptId, { minutes, reason = "" }) => {
  if (adminUser.role !== ROLES.SUPER_ADMIN && adminUser.role !== ROLES.INSTITUTION_ADMIN) {
    throw ApiError.forbidden("Only administrators can grant extra quiz time");
  }

  const attempt = await QuizAttempt.findById(attemptId);
  if (!attempt) throw ApiError.notFound("Attempt not found");

  if (
    adminUser.role === ROLES.INSTITUTION_ADMIN &&
    (!attempt.institution || String(attempt.institution) !== String(adminUser.institution))
  ) {
    throw ApiError.notFound("Attempt not found");
  }

  if (attempt.status !== IN_PROGRESS) {
    throw ApiError.conflict("Extra time can only be granted to an in-progress attempt");
  }
  if (!attempt.expiresAt) {
    throw ApiError.badRequest("This attempt does not have a time limit");
  }

  const now = new Date();
  const previousExpiresAt = attempt.expiresAt;
  const newExpiresAt = new Date(previousExpiresAt.getTime() + minutes * 60_000);

  const updated = await QuizAttempt.findOneAndUpdate(
    { _id: attempt._id, status: IN_PROGRESS, expiresAt: previousExpiresAt },
    {
      $set: { expiresAt: newExpiresAt },
      $inc: { extraTimeMinutes: minutes },
      $push: {
        extensions: {
          grantedBy: adminUser._id,
          minutesAdded: minutes,
          reason,
          previousExpiresAt,
          newExpiresAt,
          grantedAt: now,
        },
      },
    },
    { returnDocument: "after" }
  );

  if (!updated) {
    throw ApiError.conflict("Attempt deadline changed while granting extra time. Please try again.");
  }
  return updated;
};

/** { quizId: title } for attempt lists. */
const quizTitles = async (quizIds) => {
  const quizzes = await Quiz.find({ _id: { $in: quizIds } }).select("title").lean();
  return Object.fromEntries(quizzes.map((q) => [String(q._id), q.title]));
};

/** The logged-in learner's own attempts, newest first. */
export const listMyAttempts = async (user, { page, limit, quiz }) => {
  const filter = { user: user._id, ...(quiz && { quiz }) };
  await closeExpiredAttempts(filter);
  const { items, pagination } = await paginate(QuizAttempt, filter, { page, limit, sort: { createdAt: -1 } });
  return { items, pagination, titles: await quizTitles(items.map((a) => a.quiz)) };
};

/** Results of one quiz that this admin may see (their institution's learners, or everyone for super admins). */
export const listQuizResults = async (user, quiz, { page, limit }) => {
  const filter = { quiz: quiz._id, ...attemptAccessFilter(user) };
  await closeExpiredAttempts(filter);
  const { items, pagination } = await paginate(QuizAttempt, filter, { page, limit, sort: { createdAt: -1 } });
  const learners = await User.find({ _id: { $in: items.map((a) => a.user) } }).select("name email").lean();
  const byId = Object.fromEntries(learners.map((l) => [String(l._id), { id: String(l._id), name: l.name, email: l.email }]));
  return { items, pagination, learners: byId };
};

/** One attempt, if this user may see it; 404 otherwise (so guessed IDs reveal nothing). */
export const findAccessibleAttempt = async (user, attemptId) => {
  const attempt = await QuizAttempt.findOne({ _id: attemptId, ...attemptAccessFilter(user) });
  if (!attempt) throw ApiError.notFound("Attempt not found");
  return closeIfExpired(attempt);
};
