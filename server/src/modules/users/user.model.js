import mongoose from "mongoose";
import { AGE_GROUPS, GUARDIAN_CONSENT_STATUSES } from "../privacy/privacy.constants.js";
import { DEFAULT_LANGUAGE, LANGUAGE_CODES } from "../../config/languages.js";
import { ALL_ROLES, PUBLIC_REGISTRATION_ROLE } from "./user.roles.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    // Always a bcrypt hash. `select: false` keeps it out of every query
    // unless explicitly requested with .select("+password").
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ALL_ROLES, default: PUBLIC_REGISTRATION_ROLE, required: true },
    // Optional for now; becomes the basis of institution-level data isolation.
    institution: { type: mongoose.Schema.Types.ObjectId, ref: "Institution", default: null, index: true },
    isActive: { type: Boolean, default: true },
    // Raised whenever every existing session must end (password change, admin
    // reset, "sign out of all devices"). Login tokens carry the version they were
    // issued with; a token whose version no longer matches is rejected.
    tokenVersion: { type: Number, default: 0, min: 0 },
    // Set when an admin chooses the password (new member or reset). The user must
    // choose their own password before they can use anything else.
    mustChangePassword: { type: Boolean, default: false },
    // Privacy (see PRIVACY.md). The full history is in ConsentRecord; these
    // copies make "has this user accepted the current notice?" a cheap check.
    privacyNoticeVersion: { type: String, default: null },
    privacyNoticeAcceptedAt: { type: Date, default: null },
    ageGroup: { type: String, enum: Object.values(AGE_GROUPS), default: AGE_GROUPS.UNKNOWN },
    guardianConsent: {
      status: {
        type: String,
        enum: Object.values(GUARDIAN_CONSENT_STATUSES),
        default: GUARDIAN_CONSENT_STATUSES.NOT_RECORDED,
      },
      updatedAt: { type: Date, default: null },
    },
    // When the account was last deactivated; the retention period counts from here.
    deactivatedAt: { type: Date, default: null },
    // Set when the account's personal data was removed. Such an account can
    // never sign in or be reactivated; it stays only so anonymised quiz
    // results and progress still count in statistics.
    anonymisedAt: { type: Date, default: null },
    // Email verification: asked of people who sign up themselves. Accounts an
    // institution creates aren't asked (their address came from the school).
    emailVerificationRequired: { type: Boolean, default: false },
    emailVerifiedAt: { type: Date, default: null },
    // Two-step sign-in with an authenticator app (administrators). Secrets are
    // AES-256-GCM encrypted (utils/secretBox.js) and, like recovery-code
    // hashes, never selected unless a query asks for them explicitly.
    mfa: {
      enabled: { type: Boolean, default: false },
      enabledAt: { type: Date, default: null },
      secret: { type: String, default: null, select: false },
      // Set while enrolling, until the first code confirms the app is set up.
      pendingSecret: { type: String, default: null, select: false },
      pendingCreatedAt: { type: Date, default: null },
      // The last 30-second step accepted; older or equal steps are refused (no replay).
      lastUsedStep: { type: Number, default: -1 },
      recoveryCodes: {
        type: [{ _id: false, hash: { type: String, required: true }, usedAt: { type: Date, default: null } }],
        default: [],
        select: false,
      },
    },
    preferences: {
      language: { type: String, enum: LANGUAGE_CODES, default: DEFAULT_LANGUAGE },
      // Data saver: videos and large images load only when the learner asks.
      dataSaver: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
    // Safety net: even if a full document is ever sent with res.json(user),
    // the password hash and internal fields are stripped.
    toJSON: {
      transform: (doc, ret) => {
        delete ret.password;
        delete ret.tokenVersion; // internal session counter, never sent to clients
        delete ret.mfa; // authenticator secrets and recovery-code hashes
        delete ret.__v;
        return ret;
      },
    },
  }
);

// The retention job looks for deactivated, not yet anonymised accounts.
userSchema.index({ isActive: 1, anonymisedAt: 1, deactivatedAt: 1 });

const User = mongoose.models.User ?? mongoose.model("User", userSchema);

export default User;
