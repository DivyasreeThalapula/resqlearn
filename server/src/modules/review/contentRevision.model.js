import mongoose from "mongoose";
import { ENTITY_TYPES } from "./review.constants.js";

const { ObjectId } = mongoose.Schema.Types;

/** Append-only snapshot of a module, quiz, or simulation at a specific version. */
const contentRevisionSchema = new mongoose.Schema(
  {
    entityType: { type: String, enum: Object.values(ENTITY_TYPES), required: true },
    entityId: { type: ObjectId, required: true },
    version: { type: Number, required: true, min: 1 },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    changeSummary: { type: String, trim: true, maxlength: 500, default: "" },
    createdBy: { type: ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

contentRevisionSchema.index({ entityType: 1, entityId: 1, version: 1 }, { unique: true });
contentRevisionSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });

const ContentRevision =
  mongoose.models.ContentRevision ?? mongoose.model("ContentRevision", contentRevisionSchema);

export default ContentRevision;
