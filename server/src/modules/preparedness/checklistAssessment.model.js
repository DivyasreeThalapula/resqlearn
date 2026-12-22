import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;
export const CHECKLIST_STATUSES = ["not_started", "in_progress", "done"];

const assessmentItemSchema = new mongoose.Schema(
  {
    itemKey: { type: String, required: true, trim: true },
    status: { type: String, enum: CHECKLIST_STATUSES, default: "not_started" },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    owner: { type: String, trim: true, maxlength: 120, default: "" },
    updatedAt: { type: Date, default: () => new Date() },
  },
  { _id: false }
);

const checklistAssessmentSchema = new mongoose.Schema(
  {
    institution: { type: ObjectId, ref: "Institution", required: true, index: true },
    templateVersion: { type: Number, required: true },
    assessmentDate: { type: Date, required: true, index: true },
    label: { type: String, trim: true, maxlength: 120, default: "" },
    items: { type: [assessmentItemSchema], default: [] },
    createdBy: { type: ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

checklistAssessmentSchema.index({ institution: 1, assessmentDate: -1 });

const ChecklistAssessment =
  mongoose.models.ChecklistAssessment ?? mongoose.model("ChecklistAssessment", checklistAssessmentSchema);
export default ChecklistAssessment;
