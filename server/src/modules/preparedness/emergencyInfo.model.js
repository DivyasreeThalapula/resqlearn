import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const contactSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 40 },
    notes: { type: String, trim: true, maxlength: 240, default: "" },
  },
  { _id: true }
);

const assemblyPointSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    location: { type: String, required: true, trim: true, maxlength: 240 },
    forClasses: { type: String, trim: true, maxlength: 200, default: "" },
  },
  { _id: true }
);

const emergencyInfoSchema = new mongoose.Schema(
  {
    institution: { type: ObjectId, ref: "Institution", required: true, unique: true },
    contacts: { type: [contactSchema], default: [] },
    assemblyPoints: { type: [assemblyPointSchema], default: [] },
    evacuationMapUrl: { type: String, trim: true, maxlength: 2000, default: "" },
    evacuationMapAlt: { type: String, trim: true, maxlength: 240, default: "Evacuation map" },
    lastReviewedAt: { type: Date, default: null },
    updatedBy: { type: ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

const EmergencyInfo = mongoose.models.EmergencyInfo ?? mongoose.model("EmergencyInfo", emergencyInfoSchema);
export default EmergencyInfo;
