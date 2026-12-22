import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: ObjectId, ref: "User", required: true, index: true },
    actorRole: { type: String, required: true },
    institution: { type: ObjectId, ref: "Institution", default: null, index: true },
    action: {
      type: String,
      required: true,
      enum: [
        "MEMBER_ROLE_CHANGED",
        "MEMBER_REMOVED",
        "PASSWORD_RESET",
        "CONTENT_PUBLISHED",
        "CONTENT_DELETED",
        "INSTITUTION_STATUS_CHANGED",
        // Account security (issue #15). Never hold tokens, codes or secrets.
        "EMAIL_VERIFICATION_SENT",
        "EMAIL_VERIFIED",
        "PASSWORD_RESET_REQUESTED",
        "PASSWORD_RESET_COMPLETED",
        "MFA_ENROLLMENT_STARTED",
        "MFA_ENABLED",
        "MFA_VERIFIED",
        "MFA_VERIFICATION_FAILED",
        "MFA_RECOVERY_CODE_USED",
        "MFA_RECOVERY_CODES_REGENERATED",
        "MFA_DISABLED",
      ],
      index: true,
    },
    resourceType: { type: String, required: true, trim: true, maxlength: 80 },
    resourceId: { type: String, required: true, trim: true, maxlength: 120 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: () => new Date(), immutable: true },
  },
  { versionKey: false }
);

// Retention policy (e.g., 365 days; override via AUDIT_RETENTION_DAYS).
const retentionDays = Number(process.env.AUDIT_RETENTION_DAYS ?? 365);
auditLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: Math.max(1, retentionDays) * 24 * 60 * 60 }
);

const blockMutation = function () {
  throw new Error("AuditLog entries are immutable and cannot be updated or deleted.");
};

auditLogSchema.pre(["updateOne", "updateMany", "findOneAndUpdate", "replaceOne"], blockMutation);
auditLogSchema.pre(["deleteOne", "deleteMany", "findOneAndDelete"], blockMutation);

const AuditLog = mongoose.models.AuditLog ?? mongoose.model("AuditLog", auditLogSchema);
export default AuditLog;
