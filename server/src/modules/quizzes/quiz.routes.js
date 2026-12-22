import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import rejectProtectedFields from "../../middleware/rejectProtectedFields.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { requireLearner, requireLearningAccess } from "../learning/learning.middleware.js";
import { ENTITY_TYPES } from "../review/review.constants.js";
import { createEntityReviewRouter } from "../review/review.routes.js";
import { ROLES } from "../users/user.roles.js";
import * as quizzes from "./quiz.controller.js";
import { toPublicQuiz } from "./quiz.serializer.js";
import * as attempts from "./quizAttempt.controller.js";
import { grantExtraTimeSchema } from "./quizAttempt.schemas.js";
import { loadVisibleQuiz, requireQuizManager } from "./quiz.middleware.js";
import {
  attemptParamsSchema,
  createQuestionSchema,
  createQuizSchema,
  listAttemptsQuerySchema,
  listQuizzesQuerySchema,
  PROTECTED_QUIZ_FIELDS,
  questionParamsSchema,
  quizParamsSchema,
  quizStatusSchema,
  reorderQuestionsSchema,
  resultsQuerySchema,
  saveAnswerSchema,
  submitAttemptSchema,
  updateQuestionSchema,
  updateQuizSchema,
} from "./quiz.schemas.js";

const { SUPER_ADMIN, INSTITUTION_ADMIN } = ROLES;
const serverDecides = (extra = []) =>
  rejectProtectedFields([...PROTECTED_QUIZ_FIELDS, ...extra], "These fields are set by the server and can't be sent");

/** /api/quizzes */
export const createQuizRouter = () => {
  const router = Router();
  router.use(authenticate, requireLearningAccess);

  router.get("/", validateQuery(listQuizzesQuerySchema), quizzes.list);
  router.post("/", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), serverDecides(), validateBody(createQuizSchema), quizzes.create);

  // One quiz the user can see (404 otherwise).
  const one = Router({ mergeParams: true });
  router.use("/:id", validateParams(quizParamsSchema), loadVisibleQuiz, one);

  one.get("/", quizzes.getOne);
  one.patch("/", requireQuizManager, serverDecides(["learningModule"]), validateBody(updateQuizSchema), quizzes.update);
  one.delete("/", requireQuizManager, quizzes.remove);
  one.patch("/status", requireQuizManager, validateBody(quizStatusSchema), quizzes.setStatus);
  one.use("/review", requireQuizManager, createEntityReviewRouter(ENTITY_TYPES.QUIZ, "quiz", toPublicQuiz));

  one.get("/questions", requireQuizManager, quizzes.questions);
  one.post("/questions", requireQuizManager, validateBody(createQuestionSchema), quizzes.addQuestion);
  one.put("/questions/order", requireQuizManager, validateBody(reorderQuestionsSchema), quizzes.reorder);
  one.patch(
    "/questions/:questionId",
    requireQuizManager,
    validateParams(questionParamsSchema),
    validateBody(updateQuestionSchema),
    quizzes.editQuestion
  );
  one.delete("/questions/:questionId", requireQuizManager, validateParams(questionParamsSchema), quizzes.removeQuestion);

  // Learners: start (or continue) an attempt, and see their own attempts at this quiz.
  one.post("/attempts", requireLearner, attempts.start);
  one.get("/attempts", requireLearner, attempts.myAttemptsForQuiz);

  // Admins: results they're allowed to see (institution admins: their institution's learners only).
  one.get("/results", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), validateQuery(resultsQuerySchema), attempts.results);

  return router;
};

/** /api/quiz-attempts */
export const createQuizAttemptRouter = () => {
  const router = Router();
  router.use(authenticate, requireLearningAccess);

  router.get("/", requireLearner, validateQuery(listAttemptsQuerySchema), attempts.myAttempts);
  router.get("/:attemptId", validateParams(attemptParamsSchema), attempts.getOne);
  router.put("/:attemptId/answers", requireLearner, validateParams(attemptParamsSchema), validateBody(saveAnswerSchema), attempts.answer);
  router.post(
    "/:attemptId/submit",
    requireLearner,
    validateParams(attemptParamsSchema),
    validateBody(submitAttemptSchema),
    attempts.submit
  );
  router.post(
    "/:attemptId/extra-time",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    validateParams(attemptParamsSchema),
    validateBody(grantExtraTimeSchema),
    attempts.grantExtraTime
  );

  return router;
};
