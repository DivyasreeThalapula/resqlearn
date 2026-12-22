// Every Mongoose model in the app, in one place. The index script imports this
// so it builds the indexes of every collection, including ones no route has
// touched yet.
import Institution from "./modules/institutions/institution.model.js";
import ConsentRecord from "./modules/privacy/consentRecord.model.js";
import LearningModule from "./modules/learning/learningModule.model.js";
import Lesson from "./modules/learning/lesson.model.js";
import LearningProgress from "./modules/progress/progress.model.js";
import Quiz from "./modules/quizzes/quiz.model.js";
import QuizAttempt from "./modules/quizzes/quizAttempt.model.js";
import QuizQuestion from "./modules/quizzes/quizQuestion.model.js";
import Simulation from "./modules/simulations/simulation.model.js";
import SimulationRun from "./modules/simulations/simulationRun.model.js";
import User from "./modules/users/user.model.js";
import EmailToken from "./modules/auth/emailToken.model.js";
import Class from "./modules/classes/class.model.js";
import JoinCode from "./modules/classes/joinCode.model.js";
import JoinRequest from "./modules/classes/joinRequest.model.js";
import ContentRevision from "./modules/review/contentRevision.model.js";
import ReviewComment from "./modules/review/reviewComment.model.js";


export const models = Object.freeze([
  ConsentRecord,
  Institution,
  LearningModule,
  Lesson,
  LearningProgress,
  Quiz,
  QuizAttempt,
  QuizQuestion,
  Simulation,
  SimulationRun,
  User,
  Class,
  JoinCode,
  JoinRequest,
  ContentRevision,
  ReviewComment,
  EmailToken,
]);
