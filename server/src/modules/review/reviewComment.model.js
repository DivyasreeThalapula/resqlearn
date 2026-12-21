import mongoose from "mongoose";
import { ROLES } from "../users/user.roles.js";
import { ENTITY_TYPES, REVIEW_ACTIONS, REVIEW_LIMITS as L } from "./review.constants.js";

const { ObjectId } = mongoose.Schema.Types;

/** Append-only review comments and workflow action log. */
const reviewCommentSchema = new mongoose.Schema(
  {
    entityType: { type: String, enum: Object.values(ENTITY_TYPES), required: true },
    entityId: { type: ObjectId, required: true },
    version: { type: Number, required: true, min: 1 },
    author: { type: ObjectId, ref: "User", required: true },
    authorRole: { type: String, enum: Object.values(ROLES), required: true },
    action: { type: String, enum: Object.values(REVIEW_ACTIONS), required: true },
    body: { type: String, trim: true, maxlength: L.commentMax, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

reviewCommentSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });

const ReviewComment = mongoose.models.ReviewComment ?? mongoose.model("ReviewComment", reviewCommentSchema);

export default ReviewComment;
