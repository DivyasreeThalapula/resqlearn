import "../helpers/testEnv.js";
import { after, afterEach, before, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import createApp from "../../src/app.js";
import AuditLog from "../../src/modules/audit/auditLog.model.js";
import EmailToken from "../../src/modules/auth/emailToken.model.js";
import { hashToken } from "../../src/modules/auth/emailFlows.service.js";
import { signAccessToken } from "../../src/modules/auth/auth.tokens.js";
import { clearSentEmails, sentEmails } from "../../src/modules/email/email.service.js";
import User from "../../src/modules/users/user.model.js";
import { hashPassword } from "../../src/utils/password.js";
import { encryptSecret } from "../../src/utils/secretBox.js";
import { generateTotpSecret, totp } from "../../src/utils/totp.js";
import { authCookieHeader, findAuthCookie, startTestServer } from "../helpers/http.js";

/*
 * HTTP-level checks of the account-security routes with the database calls
 * stubbed, so the wiring (routes, validation, cookies, gating in
 * authenticate) is tested without MongoDB. Single-use and expiry are checked
 * against a real database in tests/integration/accountSecurity.test.js.
 */

// A Mongoose-like query: awaitable, with .select() and .lean().
const query = (value) => {
  const promise = Promise.resolve(value);
  promise.select = () => query(value);
  promise.lean = () => Promise.resolve(value);
  return promise;
};
const waitFor = async (check, ms = 2000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail("timed out waiting");
};
const cookieValue = (setCookies, name) => setCookies.find((c) => c.startsWith(`${name}=`));

const ADMIN_ID = "665f1c2b9a1d4e0012345601";
let api;
let passwordHash;
let secret;

before(async () => {
  api = await startTestServer(createApp({ rateLimits: { api: 10_000, login: 1_000, mfa: 1_000, forgotPassword: 1_000, emailLink: 1_000 } }));
  passwordHash = await hashPassword("safePass123");
});
after(() => api?.close());
beforeEach(() => {
  clearSentEmails();
  secret = generateTotpSecret();
  mock.method(AuditLog, "create", async (doc) => doc);
});
afterEach(() => mock.restoreAll());

const adminWithMfa = (extra = {}) => ({
  _id: ADMIN_ID,
  name: "Asha Admin",
  email: "asha@example.com",
  role: "institution_admin",
  institution: null,
  isActive: true,
  tokenVersion: 3,
  mustChangePassword: false,
  password: passwordHash,
  mfa: { enabled: true, secret: encryptSecret(secret), lastUsedStep: -1, recoveryCodes: [] },
  ...extra,
});

describe("forgot password (no account enumeration)", () => {
  it("answers identically whether or not the account exists, and emails only a real account", async () => {
    const known = adminWithMfa({ mfa: { enabled: false } });
    mock.method(User, "findOne", (filter) => query(filter.email === known.email ? known : null));
    const created = [];
    mock.method(EmailToken, "updateMany", async () => ({}));
    mock.method(EmailToken, "create", async (doc) => {
      created.push(doc);
      return doc;
    });

    const forKnown = await api.request("POST", "/api/auth/password/forgot", { body: { email: "ASHA@example.com" } });
    const forUnknown = await api.request("POST", "/api/auth/password/forgot", { body: { email: "nobody@example.com" } });
    assert.deepEqual([forKnown.status, forUnknown.status], [202, 202]);
    assert.equal(forKnown.body.message, forUnknown.body.message);
    assert.deepEqual(Object.keys(forKnown.body).sort(), ["message", "success"]);

    await waitFor(() => sentEmails().length === 1);
    await new Promise((resolve) => setTimeout(resolve, 50)); // the unknown address must not get one either
    assert.equal(sentEmails().length, 1);
    const [email] = sentEmails();
    assert.equal(email.to, known.email);
    const token = /#token=([A-Za-z0-9_-]{43})/.exec(email.text)[1];
    assert.equal(created[0].tokenHash, hashToken(token), "only the hash is stored");
    assert.ok(created[0].expiresAt.getTime() - Date.now() <= 60 * 60 * 1000, "expires within an hour");
  });
});

describe("password reset", () => {
  it("sets a hashed password, ends every session and does not sign the user in", async () => {
    mock.method(EmailToken, "findOneAndUpdate", async () => ({ user: ADMIN_ID }));
    mock.method(EmailToken, "updateMany", async () => ({}));
    let update;
    mock.method(User, "findOneAndUpdate", async (filter, pipeline) => {
      update = pipeline[0].$set;
      return adminWithMfa();
    });
    const res = await api.request("POST", "/api/auth/password/reset", {
      body: { token: "A".repeat(43), newPassword: "brandNew123" },
    });
    assert.equal(res.status, 200, res.text);
    assert.match(update.password.$literal, /^\$2[aby]\$12\$/);
    assert.deepEqual(update.tokenVersion, { $add: [{ $ifNull: ["$tokenVersion", 0] }, 1] });
    assert.match(cookieValue(res.setCookies, "resq_token") ?? "", /resq_token=;/, "any session cookie is cleared");
    assert.equal(res.text.includes("brandNew123"), false);
  });

  it("refuses an invalid, used or expired link (400)", async () => {
    mock.method(EmailToken, "findOneAndUpdate", async () => null);
    const res = await api.request("POST", "/api/auth/password/reset", { body: { token: "A".repeat(43), newPassword: "brandNew123" } });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /invalid or has expired/);
  });
});

describe("two-step sign-in", () => {
  it("a correct password alone gives no session, only a short-lived challenge", async () => {
    mock.method(User, "findOne", () => query(adminWithMfa()));
    const res = await api.request("POST", "/api/auth/login", { body: { email: "asha@example.com", password: "safePass123" } });
    assert.equal(res.status, 200, res.text);
    assert.equal(res.body.mfaRequired, true);
    assert.equal(res.body.user, undefined, "no account details before the code");
    assert.equal(findAuthCookie(res.setCookies)?.value || null, null, "no session cookie");
    assert.match(cookieValue(res.setCookies, "resq_mfa"), /HttpOnly/i);
    assert.match(cookieValue(res.setCookies, "resq_mfa"), /Path=\/api\/auth\/mfa/);
  });

  it("the code from the app turns the challenge into a session marked as two-step verified", async () => {
    const admin = adminWithMfa();
    mock.method(User, "findOne", () => query(admin));
    mock.method(User, "findById", () => query(admin));
    mock.method(User, "updateOne", async () => ({ modifiedCount: 1 }));
    const login = await api.request("POST", "/api/auth/login", { body: { email: admin.email, password: "safePass123" } });
    const challenge = cookieValue(login.setCookies, "resq_mfa").split(";")[0];

    const wrong = await api.request("POST", "/api/auth/mfa/challenge", { body: { code: "000000" }, cookie: challenge });
    assert.equal(wrong.status, 400);

    const res = await api.request("POST", "/api/auth/mfa/challenge", { body: { code: totp(secret) }, cookie: challenge });
    assert.equal(res.status, 200, res.text);
    const session = jwt.decode(findAuthCookie(res.setCookies).value);
    assert.equal(session.mfa, true);
    assert.equal(session.ver, 3);
  });

  it("the challenge can't be used as a session, and a session can't be used as a challenge", async () => {
    const admin = adminWithMfa();
    mock.method(User, "findOne", () => query(admin));
    mock.method(User, "findById", () => query(admin));
    const login = await api.request("POST", "/api/auth/login", { body: { email: admin.email, password: "safePass123" } });
    const challengeToken = cookieValue(login.setCookies, "resq_mfa").split(";")[0].split("=")[1];
    assert.equal((await api.request("GET", "/api/auth/me", { cookie: authCookieHeader(challengeToken) })).status, 401);
    const session = signAccessToken(ADMIN_ID, 3, { mfa: true });
    assert.equal((await api.request("POST", "/api/auth/mfa/challenge", { body: { code: totp(secret) }, cookie: `resq_mfa=${session}` })).status, 401);
  });

  it("an account with two-step sign-in on refuses any session that didn't pass it (no bypass)", async () => {
    const admin = adminWithMfa();
    mock.method(User, "findById", () => query(admin));
    const without = await api.request("GET", "/api/auth/me", { cookie: authCookieHeader(signAccessToken(ADMIN_ID, 3)) });
    assert.equal(without.status, 401);
    const withMfa = await api.request("GET", "/api/auth/me", { cookie: authCookieHeader(signAccessToken(ADMIN_ID, 3, { mfa: true })) });
    assert.equal(withMfa.status, 200, withMfa.text);
    assert.equal(withMfa.body.user.security.mfaEnabled, true);
    assert.equal(withMfa.text.includes(admin.mfa.secret), false, "the encrypted secret is never sent");
    assert.equal(withMfa.text.includes(secret), false, "nor the secret itself");
    assert.equal("mfa" in withMfa.body.user, false, "no secret or recovery data in the user");
  });

  it("a super admin without it can only set it up (403 MFA_SETUP_REQUIRED elsewhere)", async () => {
    mock.method(User, "findById", () => query(adminWithMfa({ role: "super_admin", mfa: { enabled: false } })));
    const cookie = authCookieHeader(signAccessToken(ADMIN_ID, 3));
    const blocked = await api.request("GET", "/api/modules", { cookie });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, "MFA_SETUP_REQUIRED");
    const me = await api.request("GET", "/api/auth/me", { cookie });
    assert.equal(me.status, 200);
    assert.equal(me.body.user.security.mfaSetupRequired, true);
  });

  it("super admins can't turn it off", async () => {
    mock.method(User, "findById", () => query(adminWithMfa({ role: "super_admin" })));
    const res = await api.request("POST", "/api/auth/mfa/disable", {
      cookie: authCookieHeader(signAccessToken(ADMIN_ID, 3, { mfa: true })),
      body: { password: "safePass123", code: totp(secret) },
    });
    assert.equal(res.status, 403);
  });
});
