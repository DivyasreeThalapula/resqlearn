import mongoose from "mongoose";
import { CLASS_STATUSES } from "./class.constants.js";

const classSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    gradeOrYear: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    academicYear: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20, // e.g. "2026-2027"
    },
    institution: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Institution",
      required: true,
      index: true,
    },
    teachers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    students: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    status: {
      type: String,
      enum: Object.values(CLASS_STATUSES),
      default: CLASS_STATUSES.ACTIVE,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Prevent duplicate class names within the same institution and academic year.
classSchema.index({ institution: 1, name: 1, academicYear: 1 }, { unique: true });
// Fast lookup for "which classes does this teacher teach?" and D4 student checks.
classSchema.index({ institution: 1, teachers: 1 });
classSchema.index({ institution: 1, academicYear: 1, students: 1 });

const Class = mongoose.models.Class ?? mongoose.model("Class", classSchema);

export default Class;
