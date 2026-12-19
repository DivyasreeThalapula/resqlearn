import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import config from "../../src/config/env.js";
import { models } from "../../src/models.js";
import { PRIVACY_NOTICE_VERSION } from "../../src/modules/privacy/privacy.constants.js";
import { hasAcceptedCurrentNotice, isWaitingForGuardianConsent, mayBeMinor } from "../../src/modules/privacy/privacy.rules.js";
import { acceptNoticeSchema, anonymiseSchema, studentConsentSchema } from "../../src/modules/privacy/privacy.schemas.js";
import User from "../../src/modules/users/user.model.js";

const clientNotice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../client/src/features/privacy/privacyNotice.js");
const schoolId = "665f1c2b9a1d4e0012345678";
const student = (extra = {}) => ({ role: "student", institution: schoolId, ageGroup: "unknown", guardianConsent: { status: "not_recorded" }, ...extra });

describe("privacy notice version", () => {
  it("the web app shows the same version the API records", () => {
    const source = fs.readFileSync(clientNotice, "utf8");
    const match = /export const PRIVACY_NOTICE_VERSION = '([^']+)'/.exec(source);
    assert.ok(match, "client privacyNotice.js exports PRIVACY_NOTICE_VERSION");
    assert.equal(match[1], PRIVACY_NOTICE_VERSION);
  });

  it("an account has accepted the notice only for the current version", () => {
    assert.equal(hasAcceptedCurrentNotice({ privacyNoticeVersion: PRIVACY_NOTICE_VERSION }), true);
    assert.equal(hasAcceptedCurrentNotice({ privacyNoticeVersion: "older" }), false);
    assert.equal(hasAcceptedCurrentNotice({ privacyNoticeVersion: null }), false);
  });
});

describe("who waits for guardian consent (when REQUIRE_GUARDIAN_CONSENT is on)", () => {
  const on = { required: true };

  it("is off by default, so deploying this blocks nobody", () => {
    assert.equal(config.privacy.requireGuardianConsent, false);
    assert.equal(isWaitingForGuardianConsent(student()), false);
  });

  it("an institution's student of unknown age or under 18 without consent waits", () => {
    assert.equal(isWaitingForGuardianConsent(student(), on), true);
    assert.equal(isWaitingForGuardianConsent(student({ ageGroup: "under_18" }), on), true);
    assert.equal(isWaitingForGuardianConsent(student({ guardianConsent: { status: "withdrawn" } }), on), true);
    assert.equal(isWaitingForGuardianConsent(student({ guardianConsent: undefined, ageGroup: undefined }), on), true, "missing fields are treated cautiously");
  });

  it("consent given, adults, public learners and staff do not wait", () => {
    assert.equal(isWaitingForGuardianConsent(student({ guardianConsent: { status: "given" } }), on), false);
    assert.equal(isWaitingForGuardianConsent(student({ ageGroup: "18_or_over" }), on), false);
    assert.equal(isWaitingForGuardianConsent(student({ institution: null }), on), false);
    for (const role of ["teacher", "institution_admin", "super_admin"]) {
      assert.equal(isWaitingForGuardianConsent(student({ role }), on), false, role);
    }
  });

  it("nobody is assumed to be an adult", () => {
    assert.equal(mayBeMinor({}), true);
    assert.equal(mayBeMinor({ ageGroup: "unknown" }), true);
    assert.equal(mayBeMinor({ ageGroup: "18_or_over" }), false);
  });
});

describe("privacy request bodies", () => {
  it("accepting the notice needs only the version", () => {
    assert.equal(acceptNoticeSchema.safeParse({ version: PRIVACY_NOTICE_VERSION }).success, true);
    assert.equal(acceptNoticeSchema.safeParse({}).success, false);
    assert.equal(acceptNoticeSchema.safeParse({ version: "x", userId: "someone-else" }).success, false);
  });

  it("guardian consent: age group required, never for adults, reference kept short", () => {
    assert.equal(studentConsentSchema.safeParse({ ageGroup: "under_18", guardianConsent: true, reference: "Form 12" }).success, true);
    assert.equal(studentConsentSchema.safeParse({ guardianConsent: true }).success, false);
    assert.equal(studentConsentSchema.safeParse({ ageGroup: "18_or_over", guardianConsent: true }).success, false);
    assert.equal(studentConsentSchema.safeParse({ ageGroup: "under_18", reference: "x".repeat(101) }).success, false);
    assert.equal(studentConsentSchema.safeParse({ ageGroup: "toddler" }).success, false);
    assert.equal(studentConsentSchema.safeParse({ ageGroup: "under_18", institution: schoolId }).success, false, "unknown fields rejected");
    assert.equal(studentConsentSchema.parse({ ageGroup: "under_18" }).guardianConsent, false);
  });

  it("deleting data needs the email typed, compared without case or spaces", () => {
    assert.equal(anonymiseSchema.parse({ confirmEmail: " Ravi@Example.com " }).confirmEmail, "ravi@example.com");
    assert.equal(anonymiseSchema.safeParse({}).success, false);
  });
});

describe("privacy settings and model", () => {
  it("defaults: adults-only sign-up, a 365-day placeholder retention period", () => {
    assert.deepEqual({ ...config.privacy }, { publicRegistration: "adults_only", retentionDays: 365, requireGuardianConsent: false });
  });

  it("new accounts start with no notice accepted, unknown age and no consent", () => {
    const user = new User({ name: "Asha Rao", email: "asha@example.com", password: "hash" });
    assert.equal(user.privacyNoticeVersion, null);
    assert.equal(user.ageGroup, "unknown");
    assert.equal(user.guardianConsent.status, "not_recorded");
    assert.equal(user.deactivatedAt, null);
    assert.equal(user.anonymisedAt, null);
  });

  it("consent records get their indexes built during deployment", () => {
    assert.ok(models.some((model) => model.modelName === "ConsentRecord"));
  });
});
