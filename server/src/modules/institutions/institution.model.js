import mongoose from "mongoose";
import { INSTITUTION_TYPES } from "./institution.constants.js";

const addressSchema = new mongoose.Schema(
  {
    street: { type: String, trim: true, maxlength: 200 },
    city: { type: String, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100 },
    postalCode: { type: String, trim: true, maxlength: 20 },
    country: { type: String, trim: true, maxlength: 100 },
  },
  { _id: false }
);

const institutionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    // Short unique identifier, e.g. "GHS-HYD-01". Stored in upper case so
    // "ghs-hyd-01" and "GHS-HYD-01" can't both exist.
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      minlength: 3,
      maxlength: 20,
      match: /^[A-Z0-9-]+$/,
    },
    institutionType: { type: String, enum: INSTITUTION_TYPES, required: true },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, default: null },
    phone: { type: String, trim: true, maxlength: 20, default: null },
    address: { type: addressSchema, default: () => ({}) },
    website: { type: String, trim: true, maxlength: 2048, default: null },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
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

// Listing filters (status + type) and name sorting.
institutionSchema.index({ isActive: 1, institutionType: 1 });
institutionSchema.index({ name: 1 });

const Institution = mongoose.models.Institution ?? mongoose.model("Institution", institutionSchema);

export default Institution;
