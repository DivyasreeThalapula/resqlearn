import mongoose from "mongoose";
import { DEFAULT_LANGUAGE, LANGUAGE_CODES } from "../../config/languages.js";
import { SCOPES, titleKey } from "../learning/learning.constants.js";
import { governanceFields } from "../review/governance.schema.js";
import { QUIZ_DEFAULTS, QUIZ_LIMITS, QUIZ_STATUSES } from "./quiz.constants.js";

const { ObjectId } = mongoose.Schema.Types;

/**
 * A quiz belongs to one learning module and has the same owner as that
 * module: `scope` and `institution` are copied from the module by the server
 * when the quiz is created, never taken from the request.
 */
const quizSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: QUIZ_LIMITS.titleMin, maxlength: QUIZ_LIMITS.titleMax },
    titleKey: { type: String, required: true },
    description: { type: String, trim: true, maxlength: QUIZ_LIMITS.descriptionMax, default: null },
    learningModule: { type: ObjectId, ref: "LearningModule", required: true },
    // The language the content is written in (issue #15). Content from before
    // languages existed has no value and counts as English (config/languages.js).
    language: { type: String, enum: LANGUAGE_CODES, default: DEFAULT_LANGUAGE },
    scope: { type: String, enum: Object.values(SCOPES), required: true },
    institution: { type: ObjectId, ref: "Institution", default: null },
    status: { type: String, enum: Object.values(QUIZ_STATUSES), default: QUIZ_STATUSES.DRAFT },
    publishedAt: { type: Date, default: null },
    timeLimitMinutes: { type: Number, min: 1, max: QUIZ_LIMITS.timeLimitMax, default: null }, // null = no limit
    passingScore: { type: Number, min: 1, max: 100, default: QUIZ_DEFAULTS.passingScore }, // percent
    maxAttempts: { type: Number, min: 1, max: QUIZ_LIMITS.maxAttemptsMax, default: QUIZ_DEFAULTS.maxAttempts },
    // Kept up to date by the server whenever questions change.
    totalMarks: { type: Number, min: 0, default: 0 },
    questionCount: { type: Number, min: 0, default: 0 },
    createdBy: { type: ObjectId, ref: "User", required: true },
    updatedBy: { type: ObjectId, ref: "User", required: true },
    ...governanceFields(),
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.__v;
        delete ret.titleKey;
        return ret;
      },
    },
  }
);

quizSchema.pre("validate", function checkQuiz() {
  if (this.title) this.titleKey = titleKey(this.title);
  if (this.scope === SCOPES.GLOBAL && this.institution != null) {
    this.invalidate("institution", "Global quizzes cannot belong to an institution");
  }
  if (this.scope === SCOPES.INSTITUTION && this.institution == null) {
    this.invalidate("institution", "Institution quizzes must belong to an institution");
  }
  for (const field of ["passingScore", "maxAttempts", "totalMarks", "questionCount"]) {
    if (!Number.isInteger(this[field])) this.invalidate(field, `${field} must be a whole number`);
  }
  if (this.timeLimitMinutes != null && !Number.isInteger(this.timeLimitMinutes)) {
    this.invalidate("timeLimitMinutes", "Time limit must be a whole number of minutes");
  }
});

// No two quizzes with the same title in one module.
quizSchema.index({ learningModule: 1, titleKey: 1 }, { unique: true });
quizSchema.index({ status: 1, scope: 1 });
quizSchema.index({ language: 1, status: 1 });
quizSchema.index({ institution: 1, status: 1 });
quizSchema.index({ starterKey: 1 }, { unique: true, partialFilterExpression: { starterKey: { $type: "string" } } });

const Quiz = mongoose.models.Quiz ?? mongoose.model("Quiz", quizSchema);

export default Quiz;
