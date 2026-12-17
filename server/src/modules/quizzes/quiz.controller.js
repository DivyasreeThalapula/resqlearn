import { isLearner } from "../learning/learning.access.js";
import { toManagerQuestion, toPublicQuiz } from "./quiz.serializer.js";
import {
  createQuestion,
  createQuiz,
  deleteQuestion,
  deleteQuiz,
  findQuestion,
  hasAttempts,
  listQuestions,
  listQuizzes,
  moduleTitles,
  reorderQuestions,
  setQuizStatus,
  updateQuestion,
  updateQuiz,
} from "./quiz.service.js";
import QuizAttempt from "./quizAttempt.model.js";
import { ATTEMPT_STATUSES } from "./quiz.constants.js";

/** For learners: how many attempts they used, their best score and any attempt in progress, per quiz. */
const learnerAttemptInfo = async (user, quizzes) => {
  const groups = await QuizAttempt.aggregate([
    { $match: { user: user._id, quiz: { $in: quizzes.map((q) => q._id) } } },
    {
      $group: {
        _id: "$quiz",
        used: { $sum: 1 },
        bestPercentage: { $max: "$percentage" },
        inProgress: { $max: { $cond: [{ $eq: ["$status", ATTEMPT_STATUSES.IN_PROGRESS] }, "$_id", null] } },
      },
    },
  ]);
  const byQuiz = Object.fromEntries(groups.map((g) => [String(g._id), g]));
  return (quiz) => {
    const info = byQuiz[String(quiz._id)];
    const used = info?.used ?? 0;
    return {
      myAttempts: {
        used,
        remaining: Math.max(0, quiz.maxAttempts - used),
        bestPercentage: info?.bestPercentage ?? null,
        inProgressAttemptId: info?.inProgress ? String(info.inProgress) : null,
      },
    };
  };
};

export const list = async (req, res) => {
  const { items, pagination } = await listQuizzes(req.user, req.validated.query);
  const titles = await moduleTitles(items.map((q) => q.learningModule));
  const extra = isLearner(req.user) ? await learnerAttemptInfo(req.user, items) : () => ({});
  res.status(200).json({
    success: true,
    quizzes: items.map((q) =>
      toPublicQuiz(q, req.user, { moduleTitle: titles[String(q.learningModule)] ?? null, ...extra(q) })
    ),
    pagination,
  });
};

export const create = async (req, res) => {
  const quiz = await createQuiz(req.user, req.body);
  res.status(201).json({ success: true, message: "Quiz created as a draft", quiz: toPublicQuiz(quiz, req.user, { isLocked: false }) });
};

export const getOne = async (req, res) => {
  const { quiz, user } = req;
  const titles = await moduleTitles([quiz.learningModule]);
  const extras = { moduleTitle: titles[String(quiz.learningModule)] ?? null };
  if (isLearner(user)) Object.assign(extras, (await learnerAttemptInfo(user, [quiz]))(quiz));
  const quizView = toPublicQuiz(quiz, user, extras);
  if (quizView.canManage) quizView.isLocked = Boolean(await hasAttempts(quiz._id));
  res.status(200).json({ success: true, quiz: quizView });
};

export const update = async (req, res) => {
  const quiz = await updateQuiz(req.quiz, req.body, req.user);
  res.status(200).json({ success: true, message: "Quiz updated", quiz: toPublicQuiz(quiz, req.user) });
};

export const setStatus = async (req, res) => {
  const quiz = await setQuizStatus(req.quiz, req.body.status, req.user);
  res.status(200).json({
    success: true,
    message: quiz.status === "published" ? "Quiz published" : "Quiz moved back to draft",
    quiz: toPublicQuiz(quiz, req.user),
  });
};

export const remove = async (req, res) => {
  await deleteQuiz(req.quiz);
  res.status(200).json({ success: true, message: "Quiz deleted" });
};

// ----- Questions (managers only; they include the answer key) -----

export const questions = async (req, res) => {
  res.status(200).json({ success: true, questions: (await listQuestions(req.quiz._id)).map(toManagerQuestion) });
};

export const addQuestion = async (req, res) => {
  const question = await createQuestion(req.quiz, req.body, req.user);
  res.status(201).json({ success: true, message: "Question added", question: toManagerQuestion(question), quiz: toPublicQuiz(req.quiz, req.user) });
};

export const editQuestion = async (req, res) => {
  const question = await findQuestion(req.quiz._id, req.validated.params.questionId);
  const updated = await updateQuestion(req.quiz, question, req.body, req.user);
  res.status(200).json({ success: true, message: "Question updated", question: toManagerQuestion(updated), quiz: toPublicQuiz(req.quiz, req.user) });
};

export const removeQuestion = async (req, res) => {
  const question = await findQuestion(req.quiz._id, req.validated.params.questionId);
  await deleteQuestion(req.quiz, question, req.user);
  res.status(200).json({ success: true, message: "Question deleted", quiz: toPublicQuiz(req.quiz, req.user) });
};

export const reorder = async (req, res) => {
  const ordered = await reorderQuestions(req.quiz, req.body.questionIds, req.user);
  res.status(200).json({ success: true, message: "Question order saved", questions: ordered.map(toManagerQuestion) });
};
