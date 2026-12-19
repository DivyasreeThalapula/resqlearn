import config from "../../config/env.js";
import { ROLES } from "../users/user.roles.js";
import { AGE_GROUPS, GUARDIAN_CONSENT_STATUSES, PRIVACY_NOTICE_VERSION } from "./privacy.constants.js";

/** True if the user has accepted the current privacy notice version. */
export const hasAcceptedCurrentNotice = (user) => user.privacyNoticeVersion === PRIVACY_NOTICE_VERSION;

/** Under 18 or unknown: nobody is assumed to be an adult. */
export const mayBeMinor = (user) => (user.ageGroup ?? AGE_GROUPS.UNKNOWN) !== AGE_GROUPS.ADULT;

/**
 * True when REQUIRE_GUARDIAN_CONSENT is on and this is an institution's
 * student who may be under 18 and has no guardian consent recorded. Such a
 * student can only use "who am I", log out, change password and the privacy
 * routes until an admin records consent.
 */
export const isWaitingForGuardianConsent = (user, { required = config.privacy.requireGuardianConsent } = {}) =>
  Boolean(required) &&
  user.role === ROLES.STUDENT &&
  Boolean(user.institution) &&
  mayBeMinor(user) &&
  user.guardianConsent?.status !== GUARDIAN_CONSENT_STATUSES.GIVEN;

/** The privacy fields sent to the browser with a user (see toPublicUser). */
export const toPublicPrivacy = (user) => ({
  noticeVersion: user.privacyNoticeVersion ?? null,
  noticeAcceptedAt: user.privacyNoticeAcceptedAt ?? null,
  ageGroup: user.ageGroup ?? AGE_GROUPS.UNKNOWN,
  guardianConsent: user.guardianConsent?.status ?? GUARDIAN_CONSENT_STATUSES.NOT_RECORDED,
  waitingForGuardianConsent: isWaitingForGuardianConsent(user),
});
