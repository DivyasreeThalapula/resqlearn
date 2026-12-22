import Institution from "../institutions/institution.model.js";
import User from "../users/user.model.js";
import ApiError from "../../utils/ApiError.js";
import { toPublicUser } from "../users/user.serializer.js";
import { authenticateUser, registerUser } from "./auth.service.js";
import { changeOwnPassword, revokeAllSessions } from "./account.service.js";
import { clearAuthCookie, clearMfaChallengeCookie, issueSession, MFA_CHALLENGE_COOKIE_NAME, setMfaChallengeCookie } from "./auth.cookies.js";
import { verifyMfaChallengeToken } from "./auth.tokens.js";
import {
  completeEnrollment,
  disableMfa,
  recoveryCodesRemaining,
  regenerateRecoveryCodes,
  startEnrollment,
  verifyChallenge,
} from "./mfa.service.js";
import { isEmailEnabled } from "../email/email.service.js";
import {
  queueVerificationEmail,
  requestPasswordReset,
  resetPasswordWithToken,
  sendVerificationEmail,
  verifyEmail as verifyEmailToken,
} from "./emailFlows.service.js";

export const register = async (req, res) => {
  const user = await registerUser(req.body);
  queueVerificationEmail(user);
  res.status(201).json({
    success: true,
    message: "Account created successfully. Please log in.",
    user: toPublicUser(user),
  });
};

export const login = async (req, res) => {
  const user = await authenticateUser(req.body);
  if (user.mfa?.enabled) {
    // Correct password, but no session yet: the browser gets only a
    // short-lived challenge cookie, and no account details, until the code.
    clearAuthCookie(res);
    setMfaChallengeCookie(res, user);
    return res.status(200).json({
      success: true,
      mfaRequired: true,
      message: "Enter the code from your authenticator app to finish signing in.",
    });
  }
  issueSession(res, user);
  // The token lives only in the HTTP-only cookie; it is never in the response body.
  res.status(200).json({ success: true, message: "Logged in successfully", user: toPublicUser(user) });
};

export const logout = (req, res) => {
  clearAuthCookie(res);
  res.status(200).json({ success: true, message: "Logged out successfully" });
};

export const getCurrentUser = async (req, res) => {
  // The institution's name is shown on the profile page. Members can't read
  // institution records themselves, so it comes with "who am I".
  const institution = req.user.institution
    ? await Institution.findById(req.user.institution).select("name").lean()
    : null;
  res.status(200).json({
    success: true,
    user: { ...toPublicUser(req.user), institutionName: institution?.name ?? null },
  });
};

export const changePassword = async (req, res) => {
  const user = await changeOwnPassword(req.user, req.body);
  // Every older session has just ended; this browser gets a fresh one so the
  // user stays signed in here (keeping its two-step status).
  issueSession(res, user, { mfa: req.auth?.mfa });
  res.status(200).json({
    success: true,
    message: "Password changed. You have been signed out on all other devices.",
    user: toPublicUser(user),
  });
};

export const revokeSessions = async (req, res) => {
  const user = await revokeAllSessions(req.user);
  issueSession(res, user, { mfa: req.auth?.mfa });
  res.status(200).json({ success: true, message: "Signed out of all other devices." });
};

/** What the sign-in pages can offer (e.g. "Forgot password?" only when email works). */
export const capabilities = (req, res) => {
  res.status(200).json({ success: true, capabilities: { email: isEmailEnabled() } });
};

// Same answer whether or not the email belongs to an account (no enumeration).
export const FORGOT_PASSWORD_MESSAGE =
  "If an account uses that email address, we've sent it a link to reset the password. The link expires in one hour.";

export const forgotPassword = (req, res) => {
  requestPasswordReset(req.body.email);
  res.status(202).json({ success: true, message: FORGOT_PASSWORD_MESSAGE });
};

export const resetPassword = async (req, res) => {
  await resetPasswordWithToken(req.body.token, req.body.newPassword);
  // Every session has ended; the person signs in again (with two-step sign-in if it's on).
  clearAuthCookie(res);
  res.status(200).json({ success: true, message: "Your password has been changed. Please log in with your new password." });
};

export const verifyEmail = async (req, res) => {
  const user = await verifyEmailToken(req.body.token);
  res.status(200).json({ success: true, message: "Thank you. Your email address is confirmed.", user: toPublicUser(user) });
};

export const resendVerification = async (req, res) => {
  if (req.user.emailVerifiedAt) {
    return res.status(200).json({ success: true, message: "Your email address is already confirmed." });
  }
  const sent = await sendVerificationEmail(req.user);
  if (!sent) throw ApiError.serviceUnavailable("Email can't be sent right now. Please try again later.");
  res.status(200).json({ success: true, message: "We've sent you a new confirmation link." });
};

// ----- Two-step sign-in -----

/** Which account a challenge cookie is for, or null (also used to key the rate limit). */
export const challengeFrom = (req) => {
  const token = req.cookies?.[MFA_CHALLENGE_COOKIE_NAME];
  if (!token) return null;
  try {
    const payload = verifyMfaChallengeToken(token);
    return { userId: payload.sub, tokenVersion: payload.ver ?? 0 };
  } catch {
    return null;
  }
};

export const mfaChallenge = async (req, res) => {
  const challenge = challengeFrom(req);
  if (!challenge) {
    clearMfaChallengeCookie(res);
    throw ApiError.unauthorized("Your sign-in has expired. Please log in again.");
  }
  const { user, recoveryCodesRemaining: remaining } = await verifyChallenge(challenge.userId, challenge.tokenVersion, req.body);
  clearMfaChallengeCookie(res);
  issueSession(res, user, { mfa: true });
  res.status(200).json({
    success: true,
    message: "Logged in successfully",
    user: toPublicUser(user),
    ...(remaining !== undefined && { recoveryCodesRemaining: remaining }),
  });
};

export const mfaStatus = async (req, res) => {
  res.status(200).json({
    success: true,
    mfa: {
      enabled: Boolean(req.user.mfa?.enabled),
      enabledAt: req.user.mfa?.enabledAt ?? null,
      recoveryCodesRemaining: req.user.mfa?.enabled ? await recoveryCodesRemaining(req.user._id) : 0,
    },
  });
};

export const mfaSetup = async (req, res) => {
  const setup = await startEnrollment(req.user);
  res.status(200).json({ success: true, setup });
};

export const mfaEnable = async (req, res) => {
  const { user, recoveryCodes } = await completeEnrollment(req.user, req.body.code);
  // Every other session has ended; this one continues, now marked as two-step verified.
  issueSession(res, user, { mfa: true });
  res.status(200).json({
    success: true,
    message: "Two-step verification is on. Save your recovery codes now: they won't be shown again.",
    user: toPublicUser(user),
    recoveryCodes,
  });
};

export const mfaDisable = async (req, res) => {
  const user = await disableMfa(req.user, req.body);
  issueSession(res, user);
  res.status(200).json({ success: true, message: "Two-step verification is off.", user: toPublicUser(user) });
};

export const mfaRecoveryCodes = async (req, res) => {
  const recoveryCodes = await regenerateRecoveryCodes(req.user, req.body.code);
  res.status(200).json({
    success: true,
    message: "New recovery codes created. The old ones no longer work. Save these now: they won't be shown again.",
    recoveryCodes,
  });
};

export const updatePreferences = async (req, res) => {
  const changes = Object.fromEntries(Object.entries(req.body).map(([key, value]) => [`preferences.${key}`, value]));
  const user = await User.findByIdAndUpdate(req.user._id, { $set: changes }, { returnDocument: "after", runValidators: true });
  res.status(200).json({ success: true, message: "Preferences saved", user: toPublicUser(user) });
};
