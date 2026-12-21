import crypto from "node:crypto";
import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

export const generateVerificationCode = () =>
  `RESQ-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

const certificateSchema = new mongoose.Schema(
  {
    verificationCode: { type: String, required: true, unique: true, index: true },
    user: { type: ObjectId, ref: "User", required: true },
    institution: { type: ObjectId, ref: "Institution", default: null },
    module: { type: ObjectId, ref: "LearningModule", required: true },
    quiz: { type: ObjectId, ref: "Quiz", required: true },
    quizAttempt: { type: ObjectId, ref: "QuizAttempt", required: true },
    issuedAt: { type: Date, required: true, default: Date.now },
    status: { type: String, enum: ["active", "revoked"], default: "active" },
  },
  { timestamps: true }
);

certificateSchema.index({ user: 1, module: 1 }, { unique: true });
certificateSchema.index({ institution: 1, issuedAt: -1 });

const Certificate =
  mongoose.models.Certificate ?? mongoose.model("Certificate", certificateSchema);

export default Certificate;
