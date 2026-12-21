import mongoose from "mongoose";
import { REVIEW_DECISIONS, REVIEW_LIMITS as L } from "./review.constants.js";

const { ObjectId } = mongoose.Schema.Types;

const isSafeHttpsUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export const sourceReferenceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: L.refTitleMin, maxlength: L.refTitleMax },
    organization: { type: String, required: true, trim: true, minlength: L.refOrgMin, maxlength: L.refOrgMax },
    url: {
      type: String,
      trim: true,
      default: null,
      validate: { validator: (v) => v == null || isSafeHttpsUrl(v), message: "Reference URL must be an https:// link" },
    },
    section: { type: String, trim: true, maxlength: L.refSectionMax, default: null },
    year: { type: Number, min: 1950, max: 2100, default: null },
    notes: { type: String, trim: true, maxlength: L.refNotesMax, default: null },
  },
  { _id: false }
);

export const reviewMetadataSchema = new mongoose.Schema(
  {
    submittedBy: { type: ObjectId, ref: "User", default: null },
    submittedAt: { type: Date, default: null },
    submittedVersion: { type: Number, min: 1, default: null },
    reviewedBy: { type: ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    decision: { type: String, enum: [...Object.values(REVIEW_DECISIONS), null], default: null },
  },
  { _id: false }
);

export const governanceFields = () => ({
  sourceReferences: {
    type: [sourceReferenceSchema],
    default: [],
    validate: {
      validator: (list) => list.length <= L.refsMax,
      message: `At most ${L.refsMax} source references are allowed`,
    },
  },
  review: { type: reviewMetadataSchema, default: () => ({}) },
  version: { type: Number, min: 1, default: 1 },
  isStarter: { type: Boolean, default: false },
  starterKey: { type: String, trim: true, default: null },
});
