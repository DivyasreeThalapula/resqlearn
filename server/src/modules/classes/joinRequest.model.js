import mongoose from "mongoose";
import { JOIN_REQUEST_STATUSES } from "./class.constants.js";

const joinRequestSchema = new mongoose.Schema(
  {
    joinCode: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "JoinCode",
      required: true,
    },
    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
      index: true,
    },
    institution: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Institution",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(JOIN_REQUEST_STATUSES),
      default: JOIN_REQUEST_STATUSES.PENDING,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: {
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

// Prevent duplicate pending requests from the same learner for the same class.
joinRequestSchema.index(
  { class: 1, user: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: JOIN_REQUEST_STATUSES.PENDING } }
);

const JoinRequest = mongoose.models.JoinRequest ?? mongoose.model("JoinRequest", joinRequestSchema);

export default JoinRequest;
