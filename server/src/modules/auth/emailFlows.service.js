import { createHash, randomBytes } from "node:crypto";
import config from "../../config/env.js";
import { logger } from "../../config/logger.js";
import ApiError from "../../utils/ApiError.js";
import { hashPassword } from "../../utils/password.js";
import { recordAuditLog } from "../audit/auditLog.service.js";
import { passwordResetEmail, verificationEmail } from "../email/email.templates.js";
import { sendEmail } from "../email/email.service.js";
import User from "../users/user.model.js";
import EmailToken, { EMAIL_TOKEN_PURPOSES } from "./emailToken.model.js";

const { EMAIL_VERIFICATION, PASSWORD_RESET } = EMAIL_TOKEN_PURPOSES;

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // one hour
export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

/** Tokens are stored only as this hash. */
export const hashToken = (token) => createHash("sha256").update(token, "utf8").digest("hex");

/** 32 random bytes from the operating system's secure generator (43 URL-safe characters). */
export const generateToken = () => randomBytes(32).toString("base64url");

const INVALID_LINK = "This link is invalid or has expired. Please ask for a new one.";

/** Ends any unused tokens of this kind, so only the newest link works. */
const retireTokens = (userId, purpose, now = new Date()) =>
  EmailToken.updateMany({ user: userId, purpose, usedAt: null }, { $set: { usedAt: now } });

const createToken = async (user, purpose, ttlMs) => {
  const token = generateToken();
  await retireTokens(user._id, purpose);
  await EmailToken.create({ user: user._id, purpose, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + ttlMs) });
  return token;
};

/**
 * Marks a valid token as used and returns it, or null. One conditional
 * update, so two requests with the same link can never both succeed.
 */
const claimToken = (token, purpose, now = new Date()) =>
  EmailToken.findOneAndUpdate(
    { tokenHash: hashToken(token), purpose, usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
    { returnDocument: "after" }
  );

/** Links point at the web app; the token is in the fragment (see email.templates.js). */
const appLink = (path, token) => `${config.clientUrl.replace(/\/$/, "")}${path}#token=${token}`;

/**
 * Work that must not change how long a request takes (e.g. whether an
 * account exists). Runs after the response; errors are logged, never thrown.
 */
const inBackground = (label, work) => {
  setImmediate(() => {
    work().catch((error) => logger.error({ err: error }, `${label} failed`));
  });
};

// ----- Email verification -----

/** Sends (or re-sends) the verification link to a user whose email isn't confirmed yet. */
export const sendVerificationEmail = async (user) => {
  if (user.emailVerifiedAt) return false;
  const token = await createToken(user, EMAIL_VERIFICATION, EMAIL_VERIFICATION_TTL_MS);
  const sent = await sendEmail({
    to: user.email,
    template: "email_verification",
    ...verificationEmail({ name: user.name, link: appLink("/verify-email", token), hours: EMAIL_VERIFICATION_TTL_MS / 3_600_000 }),
  });
  if (sent) {
    await recordAuditLog({ actor: user, action: "EMAIL_VERIFICATION_SENT", resourceType: "user", resourceId: user._id });
  }
  return sent;
};

/** After registration: sent in the background so sign-up is never slowed or broken by email. */
export const queueVerificationEmail = (user) => inBackground("Verification email", () => sendVerificationEmail(user));

export const verifyEmail = async (token) => {
  const claimed = await claimToken(token, EMAIL_VERIFICATION);
  if (!claimed) throw ApiError.badRequest(INVALID_LINK);
  const user = await User.findOneAndUpdate(
    { _id: claimed.user, anonymisedAt: null },
    [{ $set: { emailVerifiedAt: { $ifNull: ["$emailVerifiedAt", "$$NOW"] } } }],
    { returnDocument: "after", updatePipeline: true }
  );
  if (!user) throw ApiError.badRequest(INVALID_LINK);
  await recordAuditLog({ actor: user, action: "EMAIL_VERIFIED", resourceType: "user", resourceId: user._id });
  return user;
};

// ----- Password reset -----

/**
 * "Forgot password". The answer is the same, and takes the same time,
 * whether or not the email belongs to an account: all lookups and sending
 * happen after the response has been sent.
 */
export const requestPasswordReset = (email) => {
  inBackground("Password reset request", async () => {
    const user = await User.findOne({ email, isActive: true, anonymisedAt: null });
    if (!user) return;
    const token = await createToken(user, PASSWORD_RESET, PASSWORD_RESET_TTL_MS);
    await recordAuditLog({ actor: user, action: "PASSWORD_RESET_REQUESTED", resourceType: "user", resourceId: user._id });
    await sendEmail({
      to: user.email,
      template: "password_reset",
      ...passwordResetEmail({ name: user.name, link: appLink("/reset-password", token), minutes: PASSWORD_RESET_TTL_MS / 60_000 }),
    });
  });
};

/**
 * Sets a new password from a reset link. The link works once and for one
 * hour; using it ends every session of the account (tokenVersion) and does
 * NOT sign the user in, so two-step sign-in still applies at the next login.
 */
export const resetPasswordWithToken = async (token, newPassword) => {
  const claimed = await claimToken(token, PASSWORD_RESET);
  if (!claimed) throw ApiError.badRequest(INVALID_LINK);

  const password = await hashPassword(newPassword);
  const user = await User.findOneAndUpdate(
    { _id: claimed.user, isActive: true, anonymisedAt: null },
    [
      {
        $set: {
          // $literal: a bcrypt hash starts with "$", which a pipeline would read as a field path.
          password: { $literal: password },
          mustChangePassword: false,
          tokenVersion: { $add: [{ $ifNull: ["$tokenVersion", 0] }, 1] },
          // Opening the link proves the person controls this address.
          emailVerifiedAt: { $ifNull: ["$emailVerifiedAt", "$$NOW"] },
        },
      },
    ],
    { returnDocument: "after", updatePipeline: true }
  );
  if (!user) throw ApiError.badRequest(INVALID_LINK);

  await retireTokens(user._id, PASSWORD_RESET);
  await recordAuditLog({ actor: user, action: "PASSWORD_RESET_COMPLETED", resourceType: "user", resourceId: user._id });
  return user;
};
