/*
 * Privacy settings that a privacy/legal adviser still has to confirm
 * (see PRIVACY.md, "Decisions needing an adviser"). Nothing here is a
 * statement that ResQLearn meets any law.
 */

/**
 * The version of the privacy notice users are asked to accept. Change it
 * whenever the notice text changes (client/src/features/privacy/privacyNotice.js
 * must carry the same version; a unit test checks this). Everyone then sees the
 * new notice once and their acceptance is recorded again.
 */
export const PRIVACY_NOTICE_VERSION = "2026-12-draft-1";

/** "draft" until the adviser has reviewed the text; then "reviewed". */
export const PRIVACY_NOTICE_STATUS = "draft";

export const CONSENT_TYPES = Object.freeze({
  PRIVACY_NOTICE: "privacy_notice",
  GUARDIAN_CONSENT: "guardian_consent",
});

export const CONSENT_ACTIONS = Object.freeze({ GIVEN: "given", WITHDRAWN: "withdrawn" });

/** How a consent record was made. */
export const CONSENT_METHODS = Object.freeze({
  REGISTRATION: "registration", // the user accepted while signing up
  IN_APP: "in_app", // the user accepted after signing in
  INSTITUTION: "institution", // an institution admin recorded it (e.g. a parent's signed form)
  PLATFORM: "platform", // a super admin recorded it
});

/**
 * Age groups. Only the group is stored, never a date of birth. "unknown"
 * (the default for accounts an institution creates) is treated like
 * "under_18" wherever it matters, so nobody is assumed to be an adult.
 */
export const AGE_GROUPS = Object.freeze({
  UNKNOWN: "unknown",
  UNDER_18: "under_18",
  ADULT: "18_or_over",
});

export const GUARDIAN_CONSENT_STATUSES = Object.freeze({
  NOT_RECORDED: "not_recorded",
  GIVEN: "given",
  WITHDRAWN: "withdrawn",
});

/** Public self-registration: "adults_only" (people who confirm they are 18 or over) or "closed". */
export const REGISTRATION_MODES = Object.freeze({ ADULTS_ONLY: "adults_only", CLOSED: "closed" });

/** What an anonymised account looks like. */
export const ANONYMISED_NAME = "Deleted user";
export const anonymisedEmail = (userId) => `deleted-${userId}@anonymised.invalid`;
