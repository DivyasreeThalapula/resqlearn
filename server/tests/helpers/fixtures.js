import mongoose from "mongoose";
import Institution from "../../src/modules/institutions/institution.model.js";
import User from "../../src/modules/users/user.model.js";
import { signAccessToken } from "../../src/modules/auth/auth.tokens.js";
import { canUseMfa, isMfaRequired } from "../../src/modules/auth/mfa.rules.js";
import { encryptSecret } from "../../src/utils/secretBox.js";
import { generateTotpSecret, timeStep, totp, TOTP_PERIOD_SECONDS } from "../../src/utils/totp.js";
import { hashPassword } from "../../src/utils/password.js";
import { PRIVACY_NOTICE_VERSION } from "../../src/modules/privacy/privacy.constants.js";
import { authCookieHeader } from "./http.js";

export const TEST_PASSWORD = "safePass123";

/** What public sign-up needs besides name, email and password (issue #4). */
export const REGISTRATION_CONSENT = Object.freeze({
  acceptPrivacyNotice: true,
  privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
  confirmAdult: true,
});

let cachedHash;
const passwordHash = async () => (cachedHash ??= await hashPassword(TEST_PASSWORD));

/**
 * Inserts a user directly and returns { user, cookie } for an authenticated
 * session, plus `totpSecret` when two-step sign-in is on.
 *
 * Super admins must use two-step sign-in (issue #15), so by default they are
 * created with it already set up and their cookie is a session that passed
 * it, the same as after a real sign-in. Pass `mfa: false` for a super admin
 * who still has to set it up, or `mfa: true` for an institution admin who
 * turned it on. Other roles can't use it.
 */
export const createTestUser = async (
  role,
  { institution = null, isActive = true, name, email, mfa = isMfaRequired({ role }) } = {}
) => {
  if (mfa && !canUseMfa({ role })) throw new Error(`${role} accounts can't use two-step sign-in`);
  const id = new mongoose.Types.ObjectId();
  const totpSecret = mfa ? generateTotpSecret() : null;
  const user = await User.create({
    _id: id,
    name: name ?? `${role} ${id.toString().slice(-4)}`,
    email: email ?? `${role}.${id}@example.com`,
    password: await passwordHash(),
    role,
    institution,
    isActive,
    ...(mfa && { mfa: { enabled: true, enabledAt: new Date(), secret: encryptSecret(totpSecret), lastUsedStep: -1, recoveryCodes: [] } }),
  });
  return {
    user,
    cookie: authCookieHeader(signAccessToken(user._id, user.tokenVersion ?? 0, { mfa })),
    ...(mfa && { totpSecret }),
  };
};

/**
 * A code the server will accept now for this account. Each code works once
 * (the server remembers the last time step used), so after a recent sign-in
 * this takes the next step still inside the allowed window (one step either
 * side of now). If even that has been used, the test is signing in faster
 * than codes change: it waits for the next 30-second step, as a person would.
 */
export const nextTotpCode = async (userId, totpSecret) => {
  for (;;) {
    const { mfa } = await User.findById(userId).select("mfa.lastUsedStep").lean();
    const now = timeStep();
    const step = Math.max(now - 1, (mfa?.lastUsedStep ?? -1) + 1);
    if (step <= now + 1) return totp(totpSecret, new Date(step * TOTP_PERIOD_SECONDS * 1000));
    await new Promise((resolve) => setTimeout(resolve, ((now + 1) * TOTP_PERIOD_SECONDS * 1000) - Date.now() + 50));
  }
};

/**
 * Signs in through the real endpoints: the password, then, for an account
 * with two-step sign-in, the authenticator code. Returns the final response
 * (status 200 with `user` and the session cookie on success), so tests read it
 * the same way for every role.
 */
export const signInWithPassword = async (api, { email, password = TEST_PASSWORD, user, totpSecret }) => {
  const res = await api.request("POST", "/api/auth/login", { body: { email: email ?? user.email, password } });
  if (res.status !== 200 || !res.body?.mfaRequired) return res;
  if (!totpSecret || !user) throw new Error(`${email ?? user?.email} needs a two-step code: pass { user, totpSecret }`);
  const challenge = res.setCookies.find((cookie) => cookie.startsWith("resq_mfa=")).split(";")[0];
  return api.request("POST", "/api/auth/mfa/challenge", {
    cookie: challenge,
    body: { code: await nextTotpCode(user._id, totpSecret) },
  });
};

let counter = 0;
export const createTestInstitution = (overrides = {}) => {
  counter += 1;
  return Institution.create({
    name: `Test School ${counter}`,
    code: `TST-${counter}`,
    institutionType: "school",
    createdBy: new mongoose.Types.ObjectId(),
    ...overrides,
  });
};
