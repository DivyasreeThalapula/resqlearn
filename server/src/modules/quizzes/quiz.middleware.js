import ApiError from "../../utils/ApiError.js";
import { canManageModule } from "../learning/learning.access.js";
import { findVisibleQuiz } from "./quiz.service.js";

/** Loads the quiz in the URL if this user may see it (404 otherwise). */
export const loadVisibleQuiz = async (req, res, next) => {
  req.quiz = await findVisibleQuiz(req.user, req.validated.params.id);
  next();
};

/** Only the quiz's managers (same rule as its learning module) may change it. */
export const requireQuizManager = (req, res, next) => {
  if (!canManageModule(req.user, req.quiz)) throw ApiError.forbidden("You don't have permission to change this quiz");
  next();
};
