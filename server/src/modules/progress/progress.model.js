import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

/** One record per user per module (enforced by a unique index). */
const learningProgressSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true },
    module: { type: ObjectId, ref: "LearningModule", required: true },
    // The user's institution when they started; useful for future institution reports.
    institution: { type: ObjectId, ref: "Institution", default: null },
    completedLessons: { type: [{ type: ObjectId, ref: "Lesson" }], default: [] },
    lastAccessedLesson: { type: ObjectId, ref: "Lesson", default: null },
    completionPercentage: { type: Number, min: 0, max: 100, default: 0 },
    startedAt: { type: Date, default: Date.now },
    lastAccessedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

learningProgressSchema.index({ user: 1, module: 1 }, { unique: true });
learningProgressSchema.index({ module: 1 });
learningProgressSchema.index({ institution: 1, module: 1 });

const LearningProgress =
  mongoose.models.LearningProgress ?? mongoose.model("LearningProgress", learningProgressSchema);

export default LearningProgress;
