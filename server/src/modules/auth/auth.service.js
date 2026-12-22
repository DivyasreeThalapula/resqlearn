import User from "../users/user.model.js";
import { PUBLIC_REGISTRATION_ROLE } from "../users/user.roles.js";
import { createUserAccount } from "../users/user.service.js";
import { AGE_GROUPS, CONSENT_METHODS, PRIVACY_NOTICE_VERSION } from "../privacy/privacy.constants.js";
import { assertCurrentNoticeVersion, recordNoticeAcceptance } from "../privacy/privacy.service.js";
import ApiError from "../../utils/ApiError.js";
import { getDummyPasswordHash, verifyPassword } from "../../utils/password.js";

/**
 * Public sign-up always creates a student with no institution. The role is
 * set here on the server, never taken from the request. The person has
 * accepted the current privacy notice and confirmed they are 18 or over
 * (checked by registerSchema); both are recorded.
 */
export const registerUser = async ({ name, email, password, privacyNoticeVersion }) => {
  assertCurrentNoticeVersion(privacyNoticeVersion);
  const acceptedAt = new Date();
  const user = await createUserAccount({
    name,
    email,
    password,
    role: PUBLIC_REGISTRATION_ROLE,
    ageGroup: AGE_GROUPS.ADULT,
    privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
    privacyNoticeAcceptedAt: acceptedAt,
    // People who sign up themselves confirm their email address (issue #15).
    emailVerificationRequired: true,
  });
  try {
    await recordNoticeAcceptance(user, CONSENT_METHODS.REGISTRATION, acceptedAt);
  } catch (error) {
    // No account without its consent record: undo, so the person can try again.
    await User.deleteOne({ _id: user._id });
    throw error;
  }
  return user;
};

export const authenticateUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+password");

  // Always run bcrypt, even for unknown emails, so response time doesn't
  // reveal which emails are registered.
  const passwordMatches = await verifyPassword(
    password,
    user?.password ?? (await getDummyPasswordHash())
  );

  if (!user || !passwordMatches) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  // Only reached with the correct password, so this reveals nothing to guessers.
  if (!user.isActive) {
    throw ApiError.forbidden("This account has been deactivated. Please contact your administrator.");
  }

  return user;
};
