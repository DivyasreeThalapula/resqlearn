import mongoose from "mongoose";
import { ATTEMPT_STATUSES } from "./quiz.constants.js";

const { ObjectId } = mongoose.Schema.Types;

/**
 * A frozen copy of each question, taken when the attempt starts. Marking and
 * results use this copy, so an attempt is always judged against exactly the
 * questions the learner saw. `correctOption` never leaves the server before
 * the attempt is finished (see quiz.serializer.js).
 */
const snapshotSchema = new mongoose.Schema(
  {
    question: { type: ObjectId, required: true },
    text: { type: String, required: true },
    options: [{ _id: { type: ObjectId, required: true }, text: { type: String, required: true } }],
    correctOption: { type: ObjectId, required: true },
    explanation: { type: String, required: true },
    marks: { type: Number, required: true },
    order: { type: Number, required: true },
  },
  { _id: false }
);

const extensionSchema = new mongoose.Schema(
  {
    grantedBy: { type: ObjectId, ref: "User", required: true },
    minutesAdded: { type: Number, required: true, min: 1 },
    reason: { type: String, trim: true, maxlength: 300, default: "" },
    previousExpiresAt: { type: Date, required: true },
    newExpiresAt: { type: Date, required: true },
    grantedAt: { type: Date, default: () => new Date() },
  },
  { _id: false }
);

const quizAttemptSchema = new mongoose.Schema(
  {
    quiz: { type: ObjectId, ref: "Quiz", required: true },
    user: { type: ObjectId, ref: "User", required: true },
    // The learner's institution when they started; lets institution admins see their results.
    institution: { type: ObjectId, ref: "Institution", default: null },
    attemptNumber: { type: Number, required: true, min: 1 },
    status: { type: String, enum: Object.values(ATTEMPT_STATUSES), default: ATTEMPT_STATUSES.IN_PROGRESS },
    questions: { type: [snapshotSchema], required: true },
    // questionId → chosen optionId.
    answers: { type: Map, of: ObjectId, default: () => new Map() },
    // Bumped on every saved answer so submission can tell if answers changed while marking.
    revision: { type: Number, default: 0 },
    passingScore: { type: Number, required: true }, // copied from the quiz at start
    timeLimitMinutes: { type: Number, default: null },
    extraTimeMinutes: { type: Number, default: 0, min: 0 },
    extensions: { type: [extensionSchema], default: [] },
    totalMarks: { type: Number, required: true },
    scoreObtained: { type: Number, default: null },
    percentage: { type: Number, default: null },
    passed: { type: Boolean, default: null },
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, default: null }, // null = no time limit
    submittedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Attempt numbers are unique per learner and quiz (so two "attempt 2"s can't exist).
quizAttemptSchema.index({ quiz: 1, user: 1, attemptNumber: 1 }, { unique: true });
// At most one attempt in progress per learner and quiz.
quizAttemptSchema.index(
  { quiz: 1, user: 1 },
  { unique: true, partialFilterExpression: { status: ATTEMPT_STATUSES.IN_PROGRESS }, name: "one_in_progress_per_user_quiz" }
);
quizAttemptSchema.index({ user: 1, createdAt: -1 });
quizAttemptSchema.index({ quiz: 1, institution: 1, createdAt: -1 });

const QuizAttempt = mongoose.models.QuizAttempt ?? mongoose.model("QuizAttempt", quizAttemptSchema);

export default QuizAttempt;
