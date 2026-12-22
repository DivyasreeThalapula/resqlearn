import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createMockAdapter, createDisabledAdapter } from "../../src/modules/email/email.adapters.js";
import { maskEmail } from "../../src/modules/email/email.service.js";
import { passwordResetEmail, verificationEmail } from "../../src/modules/email/email.templates.js";
import { generateToken, hashToken, PASSWORD_RESET_TTL_MS } from "../../src/modules/auth/emailFlows.service.js";
import { hashRecoveryCode, normaliseRecoveryCode } from "../../src/modules/auth/mfa.service.js";
import { isMfaSetupRequired } from "../../src/modules/auth/mfa.rules.js";
import { mfaChallengeSchema, mfaDisableSchema, resetPasswordSchema } from "../../src/modules/auth/auth.schemas.js";
import { decryptSecret, encryptSecret } from "../../src/utils/secretBox.js";
import { base32Decode, base32Encode, generateTotpSecret, hotp, otpauthUrl, totp, verifyTotp } from "../../src/utils/totp.js";

const envModule = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/config/env.js");
const rfcKey = Buffer.from("12345678901234567890");

describe("TOTP (RFC 4226 / RFC 6238)", () => {
  it("matches the RFC 4226 HOTP test vectors", () => {
    const expected = ["755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583", "399871", "520489"];
    assert.deepEqual(expected.map((_, counter) => hotp(rfcKey, counter)), expected);
  });

  it("matches the RFC 6238 SHA-1 test vectors", () => {
    for (const [seconds, code] of [[59, "94287082"], [1111111109, "07081804"], [1111111111, "14050471"], [1234567890, "89005924"], [2000000000, "69279037"]]) {
      assert.equal(totp(rfcKey, new Date(seconds * 1000), { digits: 8 }), code, String(seconds));
    }
  });

  it("accepts the current code and one step either side, and nothing else", () => {
    const secret = generateTotpSecret();
    const now = new Date("2026-12-22T10:00:15Z");
    const at = (offsetSeconds) => totp(secret, new Date(now.getTime() + offsetSeconds * 1000));
    assert.notEqual(verifyTotp(secret, at(0), { now }), null);
    assert.notEqual(verifyTotp(secret, at(-30), { now }), null);
    assert.notEqual(verifyTotp(secret, at(30), { now }), null);
    assert.equal(verifyTotp(secret, at(-90), { now }), null);
    for (const bad of ["", "12345", "1234567", "abcdef", null]) assert.equal(verifyTotp(secret, bad, { now }), null, String(bad));
  });

  it("refuses a code whose time step was already used (no replay)", () => {
    const secret = generateTotpSecret();
    const now = new Date();
    const step = verifyTotp(secret, totp(secret, now), { now });
    assert.equal(verifyTotp(secret, totp(secret, now), { now, afterStep: step }), null);
  });

  it("encodes secrets as base32 for authenticator apps", () => {
    assert.equal(base32Encode(Buffer.from("foobar")), "MZXW6YTBOI");
    assert.equal(base32Decode("mzxw 6ytb-oi").toString(), "foobar");
    assert.match(generateTotpSecret(), /^[A-Z2-7]{32}$/);
    const url = otpauthUrl({ secret: "JBSWY3DPEHPK3PXP", accountName: "a@b.com" });
    assert.match(url, /^otpauth:\/\/totp\/ResQLearn%3Aa%40b\.com\?secret=JBSWY3DPEHPK3PXP&issuer=ResQLearn/);
  });
});

describe("encrypted authenticator secrets (AES-256-GCM)", () => {
  it("round-trips, never stores the plain secret, and uses a fresh IV each time", () => {
    const a = encryptSecret("JBSWY3DPEHPK3PXP");
    const b = encryptSecret("JBSWY3DPEHPK3PXP");
    assert.notEqual(a, b);
    assert.equal(a.includes("JBSWY3DPEHPK3PXP"), false);
    assert.equal(decryptSecret(a), "JBSWY3DPEHPK3PXP");
  });

  it("detects tampering and the wrong key", () => {
    const stored = encryptSecret("JBSWY3DPEHPK3PXP");
    const parts = stored.split(".");
    parts[3] = Buffer.from("tampered!!").toString("base64url");
    assert.throws(() => decryptSecret(parts.join(".")));
    assert.throws(() => decryptSecret(stored, Buffer.alloc(32, 7)));
    assert.throws(() => decryptSecret("plain-text"));
  });
});

describe("one-time email tokens", () => {
  it("are 32 random bytes and stored only as a SHA-256 hash", () => {
    const token = generateToken();
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(generateToken(), token);
    assert.match(hashToken(token), /^[0-9a-f]{64}$/);
    assert.notEqual(hashToken(token), token);
  });

  it("password reset links expire within one hour", () => {
    assert.ok(PASSWORD_RESET_TTL_MS <= 60 * 60 * 1000);
  });

  it("put the token in the link's fragment, never in the subject", () => {
    const link = "https://app.example/reset-password#token=SECRETTOKEN";
    for (const mail of [passwordResetEmail({ name: "Asha", link, minutes: 60 }), verificationEmail({ name: "Asha", link, hours: 24 })]) {
      assert.equal(mail.subject.includes("SECRETTOKEN"), false);
      assert.ok(mail.text.includes(link));
      assert.ok(mail.html.includes(link));
    }
    assert.ok(passwordResetEmail({ name: "<b>x</b>", link, minutes: 60 }).html.includes("&lt;b&gt;"), "names are escaped in HTML");
  });

  it("reset requests are validated strictly", () => {
    assert.equal(resetPasswordSchema.safeParse({ token: generateToken(), newPassword: "safePass123" }).success, true);
    assert.equal(resetPasswordSchema.safeParse({ token: "short", newPassword: "safePass123" }).success, false);
    assert.equal(resetPasswordSchema.safeParse({ token: generateToken(), newPassword: "weak" }).success, false);
  });
});

describe("email adapters", () => {
  it("the mock adapter keeps messages in memory; the disabled one refuses", async () => {
    const mock = createMockAdapter({ limit: 2 });
    for (const n of [1, 2, 3]) await mock.send({ to: `${n}@x.com`, subject: "s", text: "t" });
    assert.deepEqual(mock.messages().map((m) => m.to), ["2@x.com", "3@x.com"]);
    await assert.rejects(createDisabledAdapter().send({}), /not configured/);
  });

  it("logs only masked addresses", () => {
    assert.equal(maskEmail("asha.rao@example.com"), "as***@example.com");
    assert.equal(maskEmail("nope"), "***");
  });
});

describe("two-step sign-in rules and requests", () => {
  it("recovery codes are compared without case, spaces or dashes", () => {
    assert.equal(normaliseRecoveryCode(" abcde-fghjk "), "ABCDEFGHJK");
    assert.equal(hashRecoveryCode("abcde fghjk"), hashRecoveryCode("ABCDE-FGHJK"));
  });

  it("only super admins without it must set it up", () => {
    assert.equal(isMfaSetupRequired({ role: "super_admin", mfa: { enabled: false } }), true);
    assert.equal(isMfaSetupRequired({ role: "super_admin", mfa: { enabled: true } }), false);
    assert.equal(isMfaSetupRequired({ role: "institution_admin", mfa: { enabled: false } }), false);
    assert.equal(isMfaSetupRequired({ role: "student" }), false);
  });

  it("the sign-in step takes a code or a recovery code, never both", () => {
    assert.equal(mfaChallengeSchema.safeParse({ code: "123456" }).success, true);
    assert.equal(mfaChallengeSchema.safeParse({ recoveryCode: "ABCDE-FGHJK" }).success, true);
    assert.equal(mfaChallengeSchema.safeParse({}).success, false);
    assert.equal(mfaChallengeSchema.safeParse({ code: "123456", recoveryCode: "ABCDE-FGHJK" }).success, false);
  });

  it("turning it off needs both the password and a code", () => {
    assert.equal(mfaDisableSchema.safeParse({ password: "x", code: "123456" }).success, true);
    assert.equal(mfaDisableSchema.safeParse({ code: "123456" }).success, false);
    assert.equal(mfaDisableSchema.safeParse({ password: "x" }).success, false);
  });
});

describe("configuration in production", () => {
  const load = (extra) =>
    spawnSync(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(envModule)})`], {
      env: { PATH: process.env.PATH, MONGODB_URI: "mongodb://127.0.0.1:27017/x", JWT_SECRET: "x".repeat(32), ...extra },
      encoding: "utf8",
    });

  it("refuses to start without MFA_ENCRYPTION_KEY or with the mock email adapter", () => {
    const noKey = load({ NODE_ENV: "production" });
    assert.equal(noKey.status, 1);
    assert.match(noKey.stderr, /MFA_ENCRYPTION_KEY/);
    const mock = load({ NODE_ENV: "production", MFA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"), EMAIL_ADAPTER: "mock" });
    assert.equal(mock.status, 1);
    assert.match(mock.stderr, /EMAIL_ADAPTER/);
    assert.equal(mock.stderr.includes(Buffer.alloc(32, 1).toString("base64")), false, "values are never printed");
  });

  it("starts with a key, and email disabled by default (D8)", () => {
    const ok = spawnSync(process.execPath, ["--input-type=module", "-e", `const { default: c } = await import(${JSON.stringify(envModule)}); process.stdout.write(c.email.adapter)`], {
      env: { PATH: process.env.PATH, NODE_ENV: "production", MONGODB_URI: "mongodb://127.0.0.1:27017/x", JWT_SECRET: "x".repeat(32), MFA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64") },
      encoding: "utf8",
    });
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(ok.stdout, "disabled");
  });
});
