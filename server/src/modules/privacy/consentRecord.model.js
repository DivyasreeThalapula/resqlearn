import mongoose from "mongoose";
import { CONSENT_ACTIONS, CONSENT_METHODS, CONSENT_TYPES } from "./privacy.constants.js";

const { ObjectId } = mongoose.Schema.Types;

/**
 * An append-only history of who accepted which privacy notice version, and of
 * guardian consent recorded or withdrawn for a student, and when. Records are
 * never edited; a withdrawal is a new record.
 */
const consentRecordSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true },
    // The user's institution at the time (null for public learners).
    institution: { type: ObjectId, ref: "Institution", default: null },
    type: { type: String, enum: Object.values(CONSENT_TYPES), required: true },
    action: { type: String, enum: Object.values(CONSENT_ACTIONS), default: CONSENT_ACTIONS.GIVEN },
    noticeVersion: { type: String, required: true },
    method: { type: String, enum: Object.values(CONSENT_METHODS), required: true },
    // Who made the record: the user themself, or the admin who recorded it.
    recordedBy: { type: ObjectId, ref: "User", required: true },
    // Optional pointer to evidence kept elsewhere, e.g. "Form 2026/114".
    // Never a parent's name, phone number or other personal details.
    reference: { type: String, trim: true, maxlength: 100, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

consentRecordSchema.index({ user: 1, createdAt: -1 });

const ConsentRecord = mongoose.models.ConsentRecord ?? mongoose.model("ConsentRecord", consentRecordSchema);

export default ConsentRecord;
