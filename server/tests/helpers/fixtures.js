import mongoose from "mongoose";
import Institution from "../../src/modules/institutions/institution.model.js";
import User from "../../src/modules/users/user.model.js";
import { signAccessToken } from "../../src/modules/auth/auth.tokens.js";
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

/** Inserts a user directly and returns { user, cookie } for an authenticated session. */
export const createTestUser = async (role, { institution = null, isActive = true, name, email } = {}) => {
  const id = new mongoose.Types.ObjectId();
  const user = await User.create({
    _id: id,
    name: name ?? `${role} ${id.toString().slice(-4)}`,
    email: email ?? `${role}.${id}@example.com`,
    password: await passwordHash(),
    role,
    institution,
    isActive,
  });
  return { user, cookie: authCookieHeader(signAccessToken(user._id)) };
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
