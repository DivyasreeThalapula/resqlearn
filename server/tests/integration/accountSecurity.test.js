import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import AuditLog from "../../src/modules/audit/auditLog.model.js";
import EmailToken from "../../src/modules/auth/emailToken.model.js";
import { clearSentEmails, sentEmails } from "../../src/modules/email/email.service.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { totp } from "../../src/utils/totp.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestUser, REGISTRATION_CONSENT, TEST_PASSWORD } from "../helpers/fixtures.js";
import { authCookieHeader, findAuthCookie, startTestServer } from "../helpers/http.js";

let api;
const call = (method, path, { cookie, body } = {}) => api.request(method, path, { cookie, body });

const waitForEmail = async (to, count = 1) => {
  const end = Date.now() + 3000;
  while (Date.now() < end) {
    const mails = sentEmails().filter((m) => m.to === to);
    if (mails.length >= count) return mails[count - 1];
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return assert.fail(`no email #${count} for ${to}`);
};
const tokenIn = (mail) => /#token=([A-Za-z0-9_-]{43})/.exec(mail.text)[1];
const sessionFrom = (res) => authCookieHeader(findAuthCookie(res.setCookies).value);
const challengeFrom = (res) => res.setCookies.find((c) => c.startsWith("resq_mfa=")).split(";")[0];
const login = (email, password = TEST_PASSWORD) => call("POST", "/api/auth/login", { body: { email, password } });
const codeAt = (secret, offsetSteps) => totp(secret, new Date(Date.now() + offsetSteps * 30_000));

before(async () => {
  await startTestDb();
  api = await startTestServer(
    createApp({ rateLimits: { api: 100_000, login: 1_000, register: 1_000, mfa: 1_000, forgotPassword: 1_000, emailLink: 1_000, emailResend: 1_000 } })
  );
});
after(async () => {
  await api?.close();
  await stopTestDb();
});
beforeEach(async () => {
  await clearTestDb();
  clearSentEmails();
});

describe("email verification (mock adapter)", () => {
  it("a new account gets a link; it confirms the address once", async () => {
    const res = await call("POST", "/api/auth/register", {
      body: { name: "Asha Rao", email: "asha@example.com", password: "safePass123", ...REGISTRATION_CONSENT },
    });
    assert.equal(res.status, 201, res.text);
    assert.equal(res.body.user.security.emailVerificationPending, true);

    const token = tokenIn(await waitForEmail("asha@example.com"));
    const stored = await EmailToken.findOne().lean();
    assert.notEqual(stored.tokenHash, token, "only the hash is stored");

    const ok = await call("POST", "/api/auth/email/verify", { body: { token } });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.body.user.security.emailVerified, true);
    assert.equal((await call("POST", "/api/auth/email/verify", { body: { token } })).status, 400, "single use");
    assert.ok(await AuditLog.exists({ action: "EMAIL_VERIFIED" }));
  });

  it("accounts an institution creates aren't asked to verify", async () => {
    const { cookie } = await createTestUser(ROLES.TEACHER);
    const me = await call("GET", "/api/auth/me", { cookie });
    assert.equal(me.body.user.security.emailVerificationPending, false);
  });
});

describe("password reset (mock adapter)", () => {
  it("gives the same answer for known and unknown emails and emails only the real account", async () => {
    const { user } = await createTestUser(ROLES.STUDENT, { email: "ravi@example.com" });
    const known = await call("POST", "/api/auth/password/forgot", { body: { email: "ravi@example.com" } });
    const unknown = await call("POST", "/api/auth/password/forgot", { body: { email: "ghost@example.com" } });
    assert.deepEqual([known.status, known.body], [unknown.status, unknown.body]);
    await waitForEmail(user.email);
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(sentEmails().filter((m) => m.to === "ghost@example.com").length, 0);
    assert.equal(await EmailToken.countDocuments(), 1);
  });

  it("resets the password once, ends every existing session, and doesn't sign in", async () => {
    const { user, cookie } = await createTestUser(ROLES.STUDENT, { email: "ravi@example.com" });
    assert.equal((await call("GET", "/api/auth/me", { cookie })).status, 200);

    await call("POST", "/api/auth/password/forgot", { body: { email: user.email } });
    const token = tokenIn(await waitForEmail(user.email));
    const reset = await call("POST", "/api/auth/password/reset", { body: { token, newPassword: "brandNew123" } });
    assert.equal(reset.status, 200, reset.text);

    assert.equal((await call("GET", "/api/auth/me", { cookie })).status, 401, "old sessions end");
    assert.equal((await login(user.email, TEST_PASSWORD)).status, 401, "old password no longer works");
    assert.equal((await login(user.email, "brandNew123")).status, 200);
    assert.equal((await call("POST", "/api/auth/password/reset", { body: { token, newPassword: "another123" } })).status, 400, "single use");
    assert.ok(await AuditLog.exists({ action: "PASSWORD_RESET_COMPLETED", actor: user._id }));
  });

  it("refuses an expired link, and an older link once a newer one was sent", async () => {
    const { user } = await createTestUser(ROLES.STUDENT, { email: "ravi@example.com" });
    await call("POST", "/api/auth/password/forgot", { body: { email: user.email } });
    const first = tokenIn(await waitForEmail(user.email, 1));
    await call("POST", "/api/auth/password/forgot", { body: { email: user.email } });
    const second = tokenIn(await waitForEmail(user.email, 2));

    assert.equal((await call("POST", "/api/auth/password/reset", { body: { token: first, newPassword: "brandNew123" } })).status, 400);
    await EmailToken.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    assert.equal((await call("POST", "/api/auth/password/reset", { body: { token: second, newPassword: "brandNew123" } })).status, 400);
    assert.equal((await login(user.email)).status, 200, "password unchanged");
  });
});

describe("two-step sign-in (TOTP)", () => {
  const enrol = async (cookie) => {
    const setup = await call("POST", "/api/auth/mfa/setup", { cookie });
    assert.equal(setup.status, 200, setup.text);
    const { secret } = setup.body.setup;
    const enabled = await call("POST", "/api/auth/mfa/enable", { cookie, body: { code: codeAt(secret, -1) } });
    assert.equal(enabled.status, 200, enabled.text);
    return { secret, recoveryCodes: enabled.body.recoveryCodes, session: sessionFrom(enabled) };
  };

  it("enrolment stores the secret encrypted and recovery codes only as hashes", async () => {
    const { user, cookie } = await createTestUser(ROLES.INSTITUTION_ADMIN);
    const { secret, recoveryCodes } = await enrol(cookie);
    assert.equal(recoveryCodes.length, 10);
    const stored = await User.findById(user._id).select("+mfa.secret +mfa.recoveryCodes").lean();
    assert.equal(stored.mfa.enabled, true);
    assert.equal(stored.mfa.secret.includes(secret), false);
    assert.equal(JSON.stringify(stored).includes(recoveryCodes[0]), false);
    assert.equal((await call("GET", "/api/auth/me", { cookie })).status, 401, "other sessions end when it's turned on");
  });

  it("login needs the code; a recovery code works exactly once", async () => {
    const { user, cookie } = await createTestUser(ROLES.INSTITUTION_ADMIN);
    const { secret, recoveryCodes } = await enrol(cookie);

    const first = await login(user.email);
    assert.equal(first.body.mfaRequired, true);
    assert.equal(findAuthCookie(first.setCookies)?.value || null, null);
    const ok = await call("POST", "/api/auth/mfa/challenge", { cookie: challengeFrom(first), body: { code: codeAt(secret, 0) } });
    assert.equal(ok.status, 200, ok.text);
    assert.equal((await call("GET", "/api/auth/me", { cookie: sessionFrom(ok) })).status, 200);

    const replay = await login(user.email);
    assert.equal((await call("POST", "/api/auth/mfa/challenge", { cookie: challengeFrom(replay), body: { code: codeAt(secret, 0) } })).status, 400, "a code can't be reused");

    const viaRecovery = await login(user.email);
    const used = await call("POST", "/api/auth/mfa/challenge", { cookie: challengeFrom(viaRecovery), body: { recoveryCode: recoveryCodes[0] } });
    assert.equal(used.status, 200, used.text);
    assert.equal(used.body.recoveryCodesRemaining, 9);
    const again = await login(user.email);
    assert.equal((await call("POST", "/api/auth/mfa/challenge", { cookie: challengeFrom(again), body: { recoveryCode: recoveryCodes[0] } })).status, 400, "single use");
    assert.ok(await AuditLog.exists({ action: "MFA_RECOVERY_CODE_USED", actor: user._id }));
  });

  it("super admins must set it up and can't get around it", async () => {
    // One who hasn't set it up yet (the fixture otherwise sets it up for them).
    const { user, cookie } = await createTestUser(ROLES.SUPER_ADMIN, { mfa: false });
    const blocked = await call("GET", "/api/institutions", { cookie });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, "MFA_SETUP_REQUIRED");

    const { secret, session } = await enrol(cookie);
    assert.equal((await call("GET", "/api/institutions", { cookie: session })).status, 200);

    // A fresh login without the code gives no usable session.
    const pending = await login(user.email);
    assert.equal(findAuthCookie(pending.setCookies)?.value || null, null);
    // A password reset doesn't sign in either, and the next login still asks for the code.
    await call("POST", "/api/auth/password/forgot", { body: { email: user.email } });
    const token = tokenIn(await waitForEmail(user.email));
    const reset = await call("POST", "/api/auth/password/reset", { body: { token, newPassword: "brandNew123" } });
    assert.equal(findAuthCookie(reset.setCookies)?.value || null, null);
    // A fresh login after password reset still requires MFA.
    const freshLogin = await login(user.email, "brandNew123");
    assert.equal(freshLogin.body.mfaRequired, true);

    // Complete MFA to obtain a valid, fresh session.
    const verified = await call("POST", "/api/auth/mfa/challenge", {
      cookie: challengeFrom(freshLogin),
      body: { code: codeAt(secret, 0) },
    });
    assert.equal(verified.status, 200, verified.text);

    // Super admins can't turn off MFA, even with a valid session.
    const off = await call("POST", "/api/auth/mfa/disable", {
      cookie: sessionFrom(verified),
      body: { password: "brandNew123", code: codeAt(secret, 1) },
    });
    assert.equal(off.status, 403, off.text);
  });

  it("turning it off needs the current password AND a valid code", async () => {
    const { user, cookie } = await createTestUser(ROLES.INSTITUTION_ADMIN);
    const { secret, session } = await enrol(cookie);
    const disable = (body) => call("POST", "/api/auth/mfa/disable", { cookie: session, body });

    assert.equal((await disable({ password: "wrongPass999", code: codeAt(secret, 0) })).status, 400);
    assert.equal((await disable({ password: TEST_PASSWORD, code: "000000" })).status, 400);
    assert.equal((await disable({ password: TEST_PASSWORD })).status, 400);
    const ok = await disable({ password: TEST_PASSWORD, code: codeAt(secret, 1) });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.body.user.security.mfaEnabled, false);
    assert.equal((await login(user.email)).body.mfaRequired, undefined);
    assert.ok(await AuditLog.exists({ action: "MFA_DISABLED", actor: user._id }));
  });

  it("students and teachers can't turn it on", async () => {
    const { cookie } = await createTestUser(ROLES.STUDENT);
    assert.equal((await call("POST", "/api/auth/mfa/setup", { cookie })).status, 403);
  });
});
