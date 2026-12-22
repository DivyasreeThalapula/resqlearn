import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

export const DRILL_TYPES = ["fire", "earthquake", "flood", "cyclone", "medical", "lockdown", "other"];
export const FOLLOW_UP_STATUSES = ["open", "in_progress", "done"];

const followUpActionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    owner: { type: String, required: true, trim: true, maxlength: 120 },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: FOLLOW_UP_STATUSES, default: "open" },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const classNoteSchema = new mongoose.Schema(
  {
    classId: { type: ObjectId, ref: "Class", required: true },
    teacher: { type: ObjectId, ref: "User", required: true },
    note: { type: String, required: true, trim: true, maxlength: 1000 },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: true }
);

const drillSchema = new mongoose.Schema(
  {
    institution: { type: ObjectId, ref: "Institution", required: true, index: true },
    type: { type: String, enum: DRILL_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    scheduledDate: { type: Date, required: true, index: true },
    classes: [{ type: ObjectId, ref: "Class" }],
    status: { type: String, enum: ["scheduled", "completed"], default: "scheduled" },
    evacuationTimeSeconds: { type: Number, min: 0, default: null },
    headcount: { type: Number, min: 0, default: null },
    problemsFound: { type: String, trim: true, maxlength: 2000, default: "" },
    followUpActions: { type: [followUpActionSchema], default: [] },
    classNotes: { type: [classNoteSchema], default: [] },
    createdBy: { type: ObjectId, ref: "User", required: true },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

drillSchema.index({ institution: 1, scheduledDate: -1 });

const Drill = mongoose.models.Drill ?? mongoose.model("Drill", drillSchema);
export default Drill;
