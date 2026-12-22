import mongoose from "mongoose";

export const EMAIL_TOKEN_PURPOSES = Object.freeze({
  EMAIL_VERIFICATION: "email_verification",
  PASSWORD_RESET: "password_reset",
});

/**
 * One-time tokens sent by email. Only a SHA-256 hash of the token is stored,
 * so a database leak doesn't reveal usable links. A token is used at most
 * once (`usedAt`), and MongoDB deletes it once it has expired.
 */
const emailTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    purpose: { type: String, enum: Object.values(EMAIL_TOKEN_PURPOSES), required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// MongoDB removes expired tokens automatically (checked about once a minute);
// the code also checks expiresAt itself, so an expired token never works.
emailTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const EmailToken = mongoose.models.EmailToken ?? mongoose.model("EmailToken", emailTokenSchema);

export default EmailToken;
