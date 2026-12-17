import mongoose from "mongoose";
import { OPTION_COUNT, QUIZ_LIMITS } from "./quiz.constants.js";

const optionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, minlength: 1, maxlength: QUIZ_LIMITS.optionMax },
});

/**
 * A single-answer multiple-choice question: exactly four options, exactly
 * one of which is correct. Stored separately from the quiz.
 */
const quizQuestionSchema = new mongoose.Schema(
  {
    quiz: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
    text: { type: String, required: true, trim: true, minlength: QUIZ_LIMITS.questionMin, maxlength: QUIZ_LIMITS.questionMax },
    options: { type: [optionSchema], required: true },
    // The _id of the correct option. Hidden from queries unless asked for
    // with .select("+correctOption"), so it can't leak by accident.
    correctOption: { type: mongoose.Schema.Types.ObjectId, required: true, select: false },
    explanation: {
      type: String,
      required: true,
      trim: true,
      minlength: QUIZ_LIMITS.explanationMin,
      maxlength: QUIZ_LIMITS.explanationMax,
    },
    marks: { type: Number, required: true, min: 1, max: QUIZ_LIMITS.marksMax, default: 1 },
    order: { type: Number, required: true, min: 1 },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.__v;
        delete ret.correctOption;
        return ret;
      },
    },
  }
);

quizQuestionSchema.pre("validate", function checkQuestion() {
  const options = this.options ?? [];
  if (options.length !== OPTION_COUNT) {
    this.invalidate("options", `A question needs exactly ${OPTION_COUNT} options`);
  } else {
    const texts = options.map((option) => (option.text ?? "").trim().toLowerCase());
    if (new Set(texts).size !== texts.length) this.invalidate("options", "Options must all be different");
  }
  if (this.isSelected("correctOption") && !options.some((option) => option._id.equals(this.correctOption))) {
    this.invalidate("correctOption", "The correct answer must be one of the question's options");
  }
  if (!Number.isInteger(this.marks)) this.invalidate("marks", "Marks must be a whole number");
  if (!Number.isInteger(this.order)) this.invalidate("order", "Order must be a whole number");
});

quizQuestionSchema.index({ quiz: 1, order: 1 });

const QuizQuestion = mongoose.models.QuizQuestion ?? mongoose.model("QuizQuestion", quizQuestionSchema);

export default QuizQuestion;
