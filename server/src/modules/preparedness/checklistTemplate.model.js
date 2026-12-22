import mongoose from "mongoose";

const templateItemSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, required: true, trim: true, maxlength: 100 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    source: { type: String, trim: true, maxlength: 240, default: "" },
  },
  { _id: false }
);

const checklistTemplateSchema = new mongoose.Schema(
  {
    version: { type: Number, required: true, min: 1, unique: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    isActive: { type: Boolean, default: true },
    items: { type: [templateItemSchema], required: true, default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

const ChecklistTemplate =
  mongoose.models.ChecklistTemplate ?? mongoose.model("ChecklistTemplate", checklistTemplateSchema);
export default ChecklistTemplate;
