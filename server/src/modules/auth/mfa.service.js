import { createHash, randomInt } from "node:crypto";
import ApiError from "../../utils/ApiError.js";
import { verifyPassword } from "../../utils/password.js";
import { decryptSecret, encryptSecret } from "../../utils/secretBox.js";
import { generateTotpSecret, otpauthUrl, verifyTotp } from "../../utils/totp.js";
import { recordAuditLog } from "../audit/auditLog.service.js";
import User from "../users/user.model.js";
import { canUseMfa, isMfaRequired } from "./mfa.rules.js";

/*
 * Two-step sign-in with an authenticator app (TOTP) for administrators.
 * Secrets are stored encrypted; recovery codes only as SHA-256 hashes; both
 * are shown to the person exactly once. Every step is recorded in the audit
 * log (never with a code or secret).
 */

export const RECOVERY_CODE_COUNT = 10;
const PENDING_SETUP_TTL_MS = 15 * 60 * 1000;
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L

const audit = (user, action, metadata) =>
  recordAuditLog({ actor: user, action, resourceType: "user", resourceId: user._id, metadata });

/** "ABCDE-FGHJK": 50 random bits, easy to read out and type. */
const generateRecoveryCode = () => {
  const chars = Array.from({ length: 10 }, () => RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)]);
  return `${chars.slice(0, 5).join("")}-${chars.slice(5).join("")}`;
};

/** Case, spaces and dashes don't matter when someone types a recovery code. */
export const normaliseRecoveryCode = (code) => String(code ?? "").toUpperCase().replace(/[\s-]/g, "");
export const hashRecoveryCode = (code) => createHash("sha256").update(normaliseRecoveryCode(code), "utf8").digest("hex");

const newRecoveryCodes = () => {
  const codes = Array.from({ length: RECOVERY_CODE_COUNT }, generateRecoveryCode);
  return { codes, stored: codes.map((code) => ({ hash: hashRecoveryCode(code), usedAt: null })) };
};

const withSecrets = (userId) => User.findById(userId).select("+mfa.secret +mfa.pendingSecret +mfa.recoveryCodes");

const invalidCode = () =>
  ApiError.badRequest("That code isn't right. Check your authenticator app and try again.", [
    { field: "code", message: "That code isn't right" },
  ]);

/**
 * Accepts a TOTP code for this user and records its time step, so the same
 * code can't be used twice. The step is saved with a conditional update, so
 * two requests with one code can't both pass.
 */
const acceptTotp = async (user, code, secretField = "secret") => {
  const encrypted = user.mfa?.[secretField];
  if (!encrypted) return false;
  const step = verifyTotp(decryptSecret(encrypted), code, { afterStep: user.mfa.lastUsedStep ?? -1 });
  if (step === null) return false;
  const updated = await User.updateOne(
    { _id: user._id, "mfa.lastUsedStep": { $lt: step } },
    { $set: { "mfa.lastUsedStep": step } }
  );
  return updated.modifiedCount === 1;
};

// ----- Enrolment -----

/** Step 1: a new secret for the authenticator app. Shown once; stored encrypted. */
export const startEnrollment = async (user) => {
  if (!canUseMfa(user)) throw ApiError.forbidden("Two-step verification is available for administrator accounts.");
  if (user.mfa?.enabled) throw ApiError.conflict("Two-step verification is already on.");

  const secret = generateTotpSecret();
  await User.updateOne(
    { _id: user._id },
    { $set: { "mfa.pendingSecret": encryptSecret(secret), "mfa.pendingCreatedAt": new Date() } }
  );
  await audit(user, "MFA_ENROLLMENT_STARTED");
  return { secret, otpauthUrl: otpauthUrl({ secret, accountName: user.email }) };
};

/**
 * Step 2: the first code from the app proves it's set up. Turns two-step
 * sign-in on, ends every other session, and returns recovery codes (once).
 */
export const completeEnrollment = async (user, code) => {
  const stored = await withSecrets(user._id);
  if (stored.mfa?.enabled) throw ApiError.conflict("Two-step verification is already on.");
  const pendingAge = Date.now() - (stored.mfa?.pendingCreatedAt?.getTime() ?? 0);
  if (!stored.mfa?.pendingSecret || pendingAge > PENDING_SETUP_TTL_MS) {
    throw ApiError.conflict("Setup has expired. Please start again.");
  }

  const step = verifyTotp(decryptSecret(stored.mfa.pendingSecret), code);
  if (step === null) {
    await audit(stored, "MFA_VERIFICATION_FAILED", { stage: "enrollment" });
    throw invalidCode();
  }

  const { codes, stored: recoveryCodes } = newRecoveryCodes();
  const updated = await User.findOneAndUpdate(
    { _id: user._id, "mfa.enabled": { $ne: true }, "mfa.pendingSecret": stored.mfa.pendingSecret },
    {
      $set: {
        "mfa.enabled": true,
        "mfa.enabledAt": new Date(),
        "mfa.secret": stored.mfa.pendingSecret,
        "mfa.pendingSecret": null,
        "mfa.pendingCreatedAt": null,
        "mfa.lastUsedStep": step,
        "mfa.recoveryCodes": recoveryCodes,
      },
      $inc: { tokenVersion: 1 },
    },
    { returnDocument: "after" }
  );
  if (!updated) throw ApiError.conflict("Two-step verification was changed meanwhile. Please reload and try again.");
  await audit(updated, "MFA_ENABLED");
  return { user: updated, recoveryCodes: codes };
};

// ----- Sign-in challenge -----

/**
 * The second sign-in step: a code from the app, or one recovery code (each
 * works once). Returns the user, or throws 400 for a wrong code.
 */
export const verifyChallenge = async (userId, tokenVersion, { code, recoveryCode }) => {
  const user = await withSecrets(userId);
  if (!user || !user.isActive || user.anonymisedAt || !user.mfa?.enabled || (user.tokenVersion ?? 0) !== tokenVersion) {
    throw ApiError.unauthorized("Your sign-in has expired. Please log in again.");
  }

  if (recoveryCode) {
    const hash = hashRecoveryCode(recoveryCode);
    const used = await User.updateOne(
      { _id: user._id, "mfa.recoveryCodes": { $elemMatch: { hash, usedAt: null } } },
      { $set: { "mfa.recoveryCodes.$.usedAt": new Date() } }
    );
    if (used.modifiedCount !== 1) {
      await audit(user, "MFA_VERIFICATION_FAILED", { stage: "sign_in", method: "recovery_code" });
      throw ApiError.badRequest("That recovery code isn't valid or has already been used.", [
        { field: "recoveryCode", message: "Not a valid unused recovery code" },
      ]);
    }
    const remaining = user.mfa.recoveryCodes.filter((entry) => !entry.usedAt && entry.hash !== hash).length;
    await audit(user, "MFA_RECOVERY_CODE_USED", { remaining });
    return { user, recoveryCodesRemaining: remaining };
  }

  if (!(await acceptTotp(user, code))) {
    await audit(user, "MFA_VERIFICATION_FAILED", { stage: "sign_in", method: "authenticator" });
    throw invalidCode();
  }
  await audit(user, "MFA_VERIFIED");
  return { user };
};

// ----- Managing it -----

/**
 * Turning it off needs the current password AND a code from the app (a
 * stolen session alone isn't enough). Not allowed for super admins.
 */
export const disableMfa = async (user, { password, code }) => {
  if (isMfaRequired(user)) throw ApiError.forbidden("Two-step verification is required for super admin accounts.");
  const stored = await User.findById(user._id).select("+password +mfa.secret");
  if (!stored.mfa?.enabled) throw ApiError.conflict("Two-step verification is already off.");

  if (!(await verifyPassword(password, stored.password))) {
    await audit(stored, "MFA_VERIFICATION_FAILED", { stage: "disable", method: "password" });
    throw ApiError.badRequest("Your password is incorrect.", [{ field: "password", message: "Incorrect password" }]);
  }
  if (!(await acceptTotp(stored, code))) {
    await audit(stored, "MFA_VERIFICATION_FAILED", { stage: "disable", method: "authenticator" });
    throw invalidCode();
  }

  const updated = await User.findOneAndUpdate(
    { _id: user._id },
    {
      $set: {
        "mfa.enabled": false,
        "mfa.enabledAt": null,
        "mfa.secret": null,
        "mfa.pendingSecret": null,
        "mfa.pendingCreatedAt": null,
        "mfa.lastUsedStep": -1,
        "mfa.recoveryCodes": [],
      },
      $inc: { tokenVersion: 1 },
    },
    { returnDocument: "after" }
  );
  await audit(updated, "MFA_DISABLED");
  return updated;
};

/** New recovery codes (the old ones stop working), after a code from the app. */
export const regenerateRecoveryCodes = async (user, code) => {
  const stored = await withSecrets(user._id);
  if (!stored.mfa?.enabled) throw ApiError.conflict("Turn on two-step verification first.");
  if (!(await acceptTotp(stored, code))) {
    await audit(stored, "MFA_VERIFICATION_FAILED", { stage: "recovery_codes", method: "authenticator" });
    throw invalidCode();
  }
  const { codes, stored: recoveryCodes } = newRecoveryCodes();
  await User.updateOne({ _id: user._id }, { $set: { "mfa.recoveryCodes": recoveryCodes } });
  await audit(stored, "MFA_RECOVERY_CODES_REGENERATED");
  return codes;
};

/** How many unused recovery codes are left (for the profile page). */
export const recoveryCodesRemaining = async (userId) => {
  const stored = await User.findById(userId).select("+mfa.recoveryCodes");
  return (stored?.mfa?.recoveryCodes ?? []).filter((entry) => !entry.usedAt).length;
};

/** For scripts/resetMfa.js (operators only, on the server): clears two-step sign-in for one account. */
export const resetMfaByEmail = async (email) => {
  const updated = await User.findOneAndUpdate(
    { email },
    {
      $set: {
        "mfa.enabled": false,
        "mfa.enabledAt": null,
        "mfa.secret": null,
        "mfa.pendingSecret": null,
        "mfa.pendingCreatedAt": null,
        "mfa.lastUsedStep": -1,
        "mfa.recoveryCodes": [],
      },
      $inc: { tokenVersion: 1 },
    },
    { returnDocument: "after" }
  );
  if (!updated) throw new Error("No account has that email address.");
  return updated;
};

