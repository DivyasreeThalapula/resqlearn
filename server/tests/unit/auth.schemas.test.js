import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loginSchema, registerSchema } from "../../src/modules/auth/auth.schemas.js";
import { PRIVACY_NOTICE_VERSION } from "../../src/modules/privacy/privacy.constants.js";

// Sign-up also needs the privacy notice accepted and the age confirmed (issue #4).
const consent = { acceptPrivacyNotice: true, privacyNoticeVersion: PRIVACY_NOTICE_VERSION, confirmAdult: true };
const valid = { name: "  Asha Rao  ", email: "  Asha.Rao@Example.COM ", password: "safePass123", ...consent };
const fieldsWithErrors = (result) => result.error.issues.map((i) => i.path.join(".") || i.keys.join(","));

describe("registerSchema", () => {
  it("accepts valid input and normalises name and email", () => {
    const result = registerSchema.safeParse(valid);
    assert.equal(result.success, true);
    assert.deepEqual(result.data, { name: "Asha Rao", email: "asha.rao@example.com", password: "safePass123", ...consent });
  });

  it("rejects missing fields", () => {
    const result = registerSchema.safeParse({});
    assert.equal(result.success, false);
    assert.deepEqual(fieldsWithErrors(result).sort(), [
      "acceptPrivacyNotice", "confirmAdult", "email", "name", "password", "privacyNoticeVersion",
    ]);
  });

  for (const [label, change] of [
    ["the privacy notice is not accepted", { acceptPrivacyNotice: false }],
    ["the notice version is missing", { privacyNoticeVersion: undefined }],
    ["the person does not confirm they are 18 or over", { confirmAdult: false }],
    ["the age confirmation is a string, not true", { confirmAdult: "true" }],
  ]) {
    it(`rejects sign-up when ${label}`, () => {
      const result = registerSchema.safeParse({ ...valid, ...change });
      assert.equal(result.success, false);
      assert.deepEqual(fieldsWithErrors(result), [Object.keys(change)[0]]);
    });
  }

  it("does not let the public set an age group or consent status directly", () => {
    for (const extra of [{ ageGroup: "18_or_over" }, { guardianConsent: "given" }, { privacyNoticeAcceptedAt: "2026-01-01" }]) {
      assert.equal(registerSchema.safeParse({ ...valid, ...extra }).error.issues[0].code, "unrecognized_keys");
    }
  });

  for (const [label, password] of [
    ["too short", "abc123"],
    ["without a number", "onlyletters"],
    ["without a letter", "1234567890"],
    ["longer than 72 bytes", `a1${"x".repeat(71)}`],
  ]) {
    it(`rejects a password ${label}`, () => {
      const result = registerSchema.safeParse({ ...valid, password });
      assert.equal(result.success, false);
      assert.deepEqual(fieldsWithErrors(result), ["password"]);
    });
  }

  for (const [label, password] of [
    ["Hindi letters and digits", "पासवर्ड123"],
    ["Telugu letters and digits", "పాస్వర్డ్9876"],
    ["emoji up to exactly 72 bytes", `Aa1${"😀".repeat(17)}x`],
    ["accented letters up to exactly 72 bytes", `a1${"é".repeat(35)}`],
  ]) {
    it(`accepts a password with ${label}`, () => {
      assert.equal(registerSchema.safeParse({ ...valid, password }).success, true);
    });
  }

  for (const [label, password] of [
    ["19 emoji + 'a1' (40 characters, 78 bytes)", `a1${"😀".repeat(19)}`],
    ["'a1' + 36 'é' (38 characters, 74 bytes)", `a1${"é".repeat(36)}`],
  ]) {
    it(`rejects ${label}: the limit is bytes, not characters`, () => {
      const result = registerSchema.safeParse({ ...valid, password });
      assert.equal(result.success, false);
      assert.match(result.error.issues[0].message, /too long/);
    });
  }

  it("rejects an invalid email and a too-short name", () => {
    const result = registerSchema.safeParse({ ...valid, email: "not-an-email", name: "A" });
    assert.equal(result.success, false);
    assert.deepEqual(fieldsWithErrors(result).sort(), ["email", "name"]);
  });

  for (const extra of [
    { role: "super_admin" },
    { role: "institution_admin" },
    { institution: "665f1c2b9a1d4e0012345678" },
    { isActive: false },
  ]) {
    it(`rejects a privileged field: ${Object.keys(extra)[0]}=${Object.values(extra)[0]}`, () => {
      const result = registerSchema.safeParse({ ...valid, ...extra });
      assert.equal(result.success, false);
      assert.equal(result.error.issues[0].code, "unrecognized_keys");
    });
  }
});

describe("loginSchema", () => {
  it("normalises the email and does not apply password rules", () => {
    const result = loginSchema.safeParse({ email: " USER@Example.com ", password: "x" });
    assert.equal(result.success, true);
    assert.equal(result.data.email, "user@example.com");
  });

  it("requires a password", () => {
    const result = loginSchema.safeParse({ email: "user@example.com", password: "" });
    assert.equal(result.success, false);
  });

  it("rejects non-string values (no query operators like {$gt: ''})", () => {
    const result = loginSchema.safeParse({ email: { $gt: "" }, password: { $gt: "" } });
    assert.equal(result.success, false);
  });
});
