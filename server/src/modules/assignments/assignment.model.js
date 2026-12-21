import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

export const ASSIGNMENT_CONTENT_TYPES = Object.freeze({
  MODULE: "module",
  QUIZ: "quiz",
  SIMULATION: "simulation",
});

const assignmentSchema = new mongoose.Schema(
  {
    institution: { type: ObjectId, ref: "Institution", required: true, index: true },
    classId: { type: ObjectId, ref: "Class", required: true, index: true },
    contentType: {
      type: String,
      enum: Object.values(ASSIGNMENT_CONTENT_TYPES),
      required: true,
    },
    contentId: { type: ObjectId, required: true },
    dueAt: { type: Date, default: null },
    assignedBy: { type: ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

assignmentSchema.index({ classId: 1, dueAt: 1 });
assignmentSchema.index({ institution: 1, classId: 1, contentType: 1, contentId: 1 }, { unique: true });

const Assignment =
  mongoose.models.Assignment ?? mongoose.model("Assignment", assignmentSchema);

export default Assignment;
