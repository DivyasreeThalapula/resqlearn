import Institution from "../institutions/institution.model.js";
import { DEFAULT_LANGUAGE, languageFilter } from "../../config/languages.js";
import { canManageModule, moduleVisibilityFilter } from "../learning/learning.access.js";
import { SCOPES } from "../learning/learning.constants.js";
import LearningModule from "../learning/learningModule.model.js";
import { visibleModuleIds } from "../learning/learningModule.service.js";
import { isCompleteOrdering, nextOrder, orderUpdates } from "../learning/lesson.ordering.js";
import { ROLES } from "../users/user.roles.js";
import ApiError from "../../utils/ApiError.js";
import { paginate } from "../../utils/pagination.js";
import { containsText } from "../../utils/queryParams.js";
import { titleKey } from "../learning/learning.constants.js";
import { ENTITY_TYPES } from "../review/review.constants.js";
import { applyContentEdit, assertNotInReview, ensureRevisionSnapshot, unpublishToDraft } from "../review/review.service.js";
import { LOCKED_MESSAGE, QUIZ_LIMITS, QUIZ_STATUSES } from "./quiz.constants.js";
import Quiz from "./quiz.model.js";
import QuizAttempt from "./quizAttempt.model.js";
import QuizQuestion from "./quizQuestion.model.js";
import { LOCKABLE_SETTINGS } from "./quiz.schemas.js";

const DUPLICATE_TITLE = "A quiz with this title already exists in this module";

// ----- Visibility -----

/**
 * The quiz in the URL, if this user may see it: the quiz must pass the module
 * visibility rules itself, and (except for super admins) its learning module
 * must be visible too. Anything else is 404.
 */
export const findVisibleQuiz = async (user, quizId) => {
  const quiz = await Quiz.findOne({ $and: [{ _id: quizId }, moduleVisibilityFilter(user)] });
  if (!quiz) throw ApiError.notFound("Quiz not found");
  if (user.role !== ROLES.SUPER_ADMIN) {
    const moduleVisible = await LearningModule.exists({ $and: [{ _id: quiz.learningModule }, moduleVisibilityFilter(user)] });
    if (!moduleVisible) throw ApiError.notFound("Quiz not found");
  }
  return quiz;
};

export const listQuizzes = async (user, { page, limit, search, module, scope, status, language }) => {
  const conditions = [moduleVisibilityFilter(user)];
  if (user.role !== ROLES.SUPER_ADMIN) conditions.push({ learningModule: { $in: await visibleModuleIds(user) } });
  if (module) conditions.push({ learningModule: module });
  if (scope) conditions.push({ scope });
  if (status !== "all") conditions.push({ status });
  if (language) conditions.push(languageFilter(language));
  if (search) conditions.push({ $or: [{ title: containsText(search) }, { description: containsText(search) }] });
  return paginate(Quiz, { $and: conditions }, { page, limit, sort: { title: 1 } });
};

/** { moduleId: title } for showing which module each quiz belongs to. */
export const moduleTitles = async (moduleIds) => {
  const modules = await LearningModule.find({ _id: { $in: moduleIds } }).select("title").lean();
  return Object.fromEntries(modules.map((m) => [String(m._id), m.title]));
};

// ----- Lock policy -----

export const hasAttempts = (quizId) => QuizAttempt.exists({ quiz: quizId });

/** Questions and scoring settings can't change once anyone has attempted the quiz. */
const assertNotLocked = async (quiz) => {
  if (await hasAttempts(quiz._id)) throw ApiError.conflict(LOCKED_MESSAGE);
};

// ----- Quizzes -----

const assertTitleAvailable = async (title, moduleId, excludeId) => {
  const filter = { learningModule: moduleId, titleKey: titleKey(title) };
  if (excludeId) filter._id = { $ne: excludeId };
  if (await Quiz.exists(filter)) throw ApiError.conflict(DUPLICATE_TITLE);
};

const saveQuiz = async (quiz) => {
  try {
    return await quiz.save();
  } catch (error) {
    if (error?.code === 11000) throw ApiError.conflict(DUPLICATE_TITLE);
    throw error;
  }
};

/**
 * Creates a draft quiz in a learning module the user manages. Its owner
 * (scope + institution) is copied from that module, which makes a quiz from
 * another institution, or a global/institution mismatch, impossible.
 */
export const createQuiz = async (user, { learningModule: moduleId, ...fields }) => {
  const module = await LearningModule.findOne({ $and: [{ _id: moduleId }, moduleVisibilityFilter(user)] });
  if (!module) throw ApiError.notFound("Learning module not found");
  if (!canManageModule(user, module)) throw ApiError.forbidden("You can only add quizzes to learning modules you manage");

  if (module.scope === SCOPES.INSTITUTION) {
    const institution = await Institution.findById(module.institution).select("isActive").lean();
    if (!institution?.isActive) throw ApiError.conflict("This institution is deactivated. Reactivate it before adding quizzes.");
  }

  await assertTitleAvailable(fields.title, module._id);
  const created = await saveQuiz(
    new Quiz({
      ...fields,
      // A quiz is in its module's language unless another one is chosen.
      language: fields.language ?? module.language ?? DEFAULT_LANGUAGE,
      learningModule: module._id,
      scope: module.scope,
      institution: module.institution ?? null,
      status: QUIZ_STATUSES.DRAFT,
      createdBy: user._id,
      updatedBy: user._id,
    })
  );
  await ensureRevisionSnapshot(ENTITY_TYPES.QUIZ, created, user, "Initial draft");
  return created;
};

export const updateQuiz = async (quiz, changes, user) => {
  assertNotInReview(quiz, "quiz");
  if (LOCKABLE_SETTINGS.some((field) => field in changes)) await assertNotLocked(quiz);
  if (changes.title && titleKey(changes.title) !== quiz.titleKey) {
    await assertTitleAvailable(changes.title, quiz.learningModule, quiz._id);
  }
  quiz.set({ ...changes, updatedBy: user._id });
  const saved = await saveQuiz(quiz);
  return applyContentEdit(ENTITY_TYPES.QUIZ, saved, user, "Quiz details updated");
};

export const setQuizStatus = async (quiz, status, user) => {
  if (status === QUIZ_STATUSES.PUBLISHED) {
    throw ApiError.conflict("Direct publishing is disabled. Submit this quiz for review and have another admin approve it.");
  }
  return unpublishToDraft(ENTITY_TYPES.QUIZ, quiz, user);
};

/** Quizzes with attempts are kept so results stay valid: unpublish them instead. */
export const deleteQuiz = async (quiz) => {
  if (await hasAttempts(quiz._id)) {
    throw ApiError.conflict("This quiz has attempts and can't be deleted, so learners' results are kept. Unpublish it instead.");
  }
  await Quiz.deleteOne({ _id: quiz._id });
  await QuizQuestion.deleteMany({ quiz: quiz._id });
};

// ----- Questions -----

const byOrder = { order: 1, createdAt: 1 };

export const listQuestions = (quizId) => QuizQuestion.find({ quiz: quizId }).select("+correctOption").sort(byOrder);

export const findQuestion = async (quizId, questionId) => {
  const question = await QuizQuestion.findOne({ _id: questionId, quiz: quizId }).select("+correctOption");
  if (!question) throw ApiError.notFound("Question not found");
  return question;
};

/** Keeps the quiz's question count and total marks in step with its questions. */
export const recalculateTotals = async (quiz, user, summary = "Questions updated") => {
  const [totals] = await QuizQuestion.aggregate([
    { $match: { quiz: quiz._id } },
    { $group: { _id: null, totalMarks: { $sum: "$marks" }, questionCount: { $sum: 1 } } },
  ]);
  quiz.totalMarks = totals?.totalMarks ?? 0;
  quiz.questionCount = totals?.questionCount ?? 0;
  return applyContentEdit(ENTITY_TYPES.QUIZ, quiz, user, summary);
};

const buildOptions = (texts, correctIndex) => {
  const options = texts.map((text) => ({ _id: new QuizQuestion.base.Types.ObjectId(), text }));
  return { options, correctOption: options[correctIndex]._id };
};

export const createQuestion = async (quiz, { options, correctOptionIndex, ...fields }, user) => {
  assertNotInReview(quiz, "quiz");
  await assertNotLocked(quiz);
  if ((await QuizQuestion.countDocuments({ quiz: quiz._id })) >= QUIZ_LIMITS.questionsMax) {
    throw ApiError.conflict(`A quiz can have at most ${QUIZ_LIMITS.questionsMax} questions`);
  }
  const last = await QuizQuestion.findOne({ quiz: quiz._id }).sort({ order: -1 }).select("order").lean();
  const question = await QuizQuestion.create({
    ...fields,
    ...buildOptions(options, correctOptionIndex),
    quiz: quiz._id,
    order: nextOrder(last?.order),
  });
  await recalculateTotals(quiz, user, "Added question");
  return findQuestion(quiz._id, question._id);
};

export const updateQuestion = async (quiz, question, { options, correctOptionIndex, ...fields }, user) => {
  assertNotInReview(quiz, "quiz");
  await assertNotLocked(quiz);
  question.set(fields);
  if (options) {
    question.set(buildOptions(options, correctOptionIndex));
  } else if (correctOptionIndex !== undefined) {
    question.correctOption = question.options[correctOptionIndex]._id;
  }
  await question.save();
  await recalculateTotals(quiz, user, "Updated question");
  return question;
};

const renumber = (quizId, ids) =>
  ids.length === 0
    ? null
    : QuizQuestion.bulkWrite(
        orderUpdates(ids).map(({ id, order }) => ({
          updateOne: { filter: { _id: id, quiz: quizId }, update: { $set: { order } } },
        }))
      );

export const deleteQuestion = async (quiz, question, user) => {
  assertNotInReview(quiz, "quiz");
  await assertNotLocked(quiz);
  const count = await QuizQuestion.countDocuments({ quiz: quiz._id });
  if (quiz.status === QUIZ_STATUSES.PUBLISHED && count <= 1) {
    throw ApiError.conflict("A published quiz needs at least one question. Move it back to draft first.");
  }
  await QuizQuestion.deleteOne({ _id: question._id });
  const remaining = await QuizQuestion.find({ quiz: quiz._id }).sort(byOrder).select("_id");
  await renumber(quiz._id, remaining.map((q) => q._id));
  await recalculateTotals(quiz, user, "Deleted question");
};

export const reorderQuestions = async (quiz, questionIds, user) => {
  assertNotInReview(quiz, "quiz");
  await assertNotLocked(quiz);
  const current = await QuizQuestion.find({ quiz: quiz._id }).distinct("_id");
  if (!isCompleteOrdering(current, questionIds)) {
    throw ApiError.badRequest("questionIds must list every question of this quiz exactly once");
  }
  await renumber(quiz._id, questionIds);
  await applyContentEdit(ENTITY_TYPES.QUIZ, quiz, user, "Reordered questions");
  return listQuestions(quiz._id);
};
