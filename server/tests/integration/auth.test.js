import { TEST_JWT_SECRET } from "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import createApp from "../../src/app.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { verifyPassword } from "../../src/utils/password.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { authCookieHeader, findAuthCookie, startTestServer } from "../helpers/http.js";
import { REGISTRATION_CONSENT } from "../helpers/fixtures.js";

const newUser = { name: "Asha Rao", email: "asha@example.com", password: "safePass123" };

let api;
// Sign-up also needs the privacy notice and age confirmation (issue #4); these tests cover the rest.
const withConsent = (body) => (typeof body === "string" ? body : { ...REGISTRATION_CONSENT, ...body });
const register = (body) => api.request("POST", "/api/auth/register", { body: withConsent(body) });
const login = (body) => api.request("POST", "/api/auth/login", { body });
const me = (cookie) => api.request("GET", "/api/auth/me", { cookie });

/** Registers and logs in; returns the Cookie header value for later requests. */
const loginAs = async (user = newUser) => {
  await register(user);
  const res = await login({ email: user.email, password: user.password });
  return authCookieHeader(findAuthCookie(res.setCookies).value);
};

before(async () => {
  await startTestDb();
  api = await startTestServer(createApp({ rateLimits: { api: 10_000, login: 1_000, register: 1_000 } }));
});
after(async () => {
  await api?.close();
  await stopTestDb();
});
beforeEach(clearTestDb);

describe("POST /api/auth/register", () => {
  it("creates a student account and returns only safe fields", async () => {
    const res = await register(newUser);
    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.deepEqual(Object.keys(res.body.user).sort(), [
      "createdAt", "email", "id", "institution", "isActive", "mustChangePassword", "name", "preferences", "privacy", "role", "security", "updatedAt",
    ]);
    assert.equal(res.body.user.role, ROLES.STUDENT);
    assert.equal(res.body.user.mustChangePassword, false, "people who choose their own password aren't forced to change it");
    assert.equal(res.body.user.institution, null);
    assert.equal(res.text.includes(newUser.password), false);
    assert.equal(findAuthCookie(res.setCookies), null, "registration does not log the user in");
    assert.equal(res.headers.get("cache-control"), "no-store");
  });

  it("stores a normalised email and a bcrypt hash, never the password", async () => {
    await register({ ...newUser, email: "  Asha@Example.COM " });
    const stored = await User.findOne({ email: "asha@example.com" }).select("+password").lean();
    assert.ok(stored);
    assert.notEqual(stored.password, newUser.password);
    assert.match(stored.password, /^\$2[aby]\$12\$/);
    assert.equal(await verifyPassword(newUser.password, stored.password), true);
  });

  it("rejects a duplicate email, whatever its letter case (409)", async () => {
    await register(newUser);
    const res = await register({ ...newUser, email: "ASHA@example.com" });
    assert.equal(res.status, 409);
    assert.equal(res.body.message, "An account with this email already exists");
    assert.equal(await User.countDocuments(), 1);
  });

  it("rejects invalid input with field-level details (400)", async () => {
    const res = await register({ name: "", email: "nope", password: "short" });
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.deepEqual([...new Set(res.body.details.map((d) => d.field))].sort(), ["email", "name", "password"]);
    assert.equal(await User.countDocuments(), 0);
  });

  it("rejects malformed JSON (400)", async () => {
    const res = await register("{bad json");
    assert.equal(res.status, 400);
  });

  for (const privileged of [
    { role: ROLES.SUPER_ADMIN },
    { role: ROLES.INSTITUTION_ADMIN },
    { role: ROLES.TEACHER },
    { institution: "65b000000000000000000002" },
    { isActive: false },
  ]) {
    it(`does not let the public set ${JSON.stringify(privileged)}`, async () => {
      const res = await register({ ...newUser, ...privileged });
      assert.equal(res.status, 400);
      assert.equal(await User.countDocuments(), 0);
    });
  }
});

describe("POST /api/auth/login", () => {
  beforeEach(() => register(newUser));

  it("sets a secure HTTP-only JWT cookie and never returns the token or hash", async () => {
    const res = await login({ email: "ASHA@example.com", password: newUser.password });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, newUser.email);

    const cookie = findAuthCookie(res.setCookies);
    assert.ok(cookie, "auth cookie is set");
    assert.equal(cookie.attributes.httponly, true);
    assert.equal(cookie.attributes.samesite, "Lax");
    assert.equal(cookie.attributes.path, "/api");
    assert.equal(cookie.attributes["max-age"], "3600");
    assert.equal(cookie.attributes.secure, undefined, "Secure is only required in production");

    const payload = jwt.verify(cookie.value, TEST_JWT_SECRET);
    assert.equal(payload.sub, res.body.user.id);
    assert.equal(res.text.includes(cookie.value), false, "token is not in the body");
    assert.equal(res.text.includes("$2"), false, "hash is not in the body");
  });

  it("gives the same generic 401 for a wrong password and an unknown email", async () => {
    const wrongPassword = await login({ email: newUser.email, password: "wrongPass123" });
    const unknownEmail = await login({ email: "nobody@example.com", password: "wrongPass123" });
    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    // Identical apart from each response's own request ID, so nothing reveals which emails exist.
    const withoutRequestId = ({ requestId, ...rest }) => (assert.ok(requestId), rest);
    assert.deepEqual(withoutRequestId(wrongPassword.body), withoutRequestId(unknownEmail.body));
    assert.equal(wrongPassword.body.message, "Invalid email or password");
    assert.equal(findAuthCookie(wrongPassword.setCookies), null);
  });

  it("refuses a deactivated account (403) without setting a cookie", async () => {
    await User.updateOne({ email: newUser.email }, { isActive: false });
    const res = await login({ email: newUser.email, password: newUser.password });
    assert.equal(res.status, 403);
    assert.equal(findAuthCookie(res.setCookies), null);
  });
});

describe("GET /api/auth/me", () => {
  it("returns 401 without a session", async () => {
    const res = await me();
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it("returns the current user with a valid session", async () => {
    const res = await me(await loginAs());
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, newUser.email);
    assert.equal(res.body.user.password, undefined);
  });

  it("rejects an expired token (401) and clears the cookie", async () => {
    await register(newUser);
    const user = await User.findOne({ email: newUser.email });
    const expired = jwt.sign(
      { sub: user.id, iss: "resqlearn-api", aud: "resqlearn-web", exp: Math.floor(Date.now() / 1000) - 5 },
      TEST_JWT_SECRET
    );
    const res = await me(authCookieHeader(expired));
    assert.equal(res.status, 401);
    assert.match(res.body.message, /expired/);
    assert.equal(findAuthCookie(res.setCookies)?.value, "");
  });

  it("rejects an invalid or forged token (401)", async () => {
    await register(newUser);
    const user = await User.findOne({ email: newUser.email });
    const forged = jwt.sign({}, "attacker-secret-attacker-secret-attacker", {
      subject: user.id, issuer: "resqlearn-api", audience: "resqlearn-web", expiresIn: 60,
    });
    assert.equal((await me(authCookieHeader("garbage"))).status, 401);
    assert.equal((await me(authCookieHeader(forged))).status, 401);
  });

  it("ignores role claims inside a token and uses the database role", async () => {
    await register(newUser);
    const user = await User.findOne({ email: newUser.email });
    const withRoleClaim = jwt.sign({ role: ROLES.SUPER_ADMIN }, TEST_JWT_SECRET, {
      subject: user.id, issuer: "resqlearn-api", audience: "resqlearn-web", expiresIn: 60,
    });
    const res = await me(authCookieHeader(withRoleClaim));
    assert.equal(res.status, 200);
    assert.equal(res.body.user.role, ROLES.STUDENT);
  });

  it("ends the session once the account is deactivated or deleted", async () => {
    const cookie = await loginAs();
    await User.updateOne({ email: newUser.email }, { isActive: false });
    assert.equal((await me(cookie)).status, 401);
    await User.deleteMany({});
    assert.equal((await me(cookie)).status, 401);
  });
});

describe("POST /api/auth/logout", () => {
  it("clears the cookie using the same attributes it was set with", async () => {
    const res = await api.request("POST", "/api/auth/logout", { cookie: await loginAs() });
    assert.equal(res.status, 200);
    const cleared = findAuthCookie(res.setCookies);
    assert.equal(cleared.value, "");
    assert.equal(cleared.attributes.path, "/api");
    assert.equal(cleared.attributes.httponly, true);
    assert.equal(cleared.attributes.samesite, "Lax");
    assert.ok(new Date(cleared.attributes.expires) < new Date(), "expiry is in the past");
  });

  it("works even without a session", async () => {
    assert.equal((await api.request("POST", "/api/auth/logout")).status, 200);
  });
});

describe("security review additions", () => {
  const EMOJI = "😀";

  it("handles two simultaneous sign-ups with one email: exactly one account", async () => {
    const results = await Promise.all([register(newUser), register(newUser)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    assert.equal(await User.countDocuments(), 1);
  });

  it("never returns the hash, even in the stored document's JSON", async () => {
    const res = await register(newUser);
    assert.equal(/\$2[aby]\$/.test(res.text), false);
    const stored = await User.findOne({ email: newUser.email }).select("+password");
    assert.equal(JSON.stringify(stored).includes("$2"), false);
  });

  it("accepts a multibyte password up to exactly 72 bytes and logs in with it", async () => {
    const password = `Aa1${EMOJI.repeat(17)}x`; // 72 bytes, 21 characters
    assert.equal((await register({ ...newUser, password })).status, 201);
    assert.equal((await login({ email: newUser.email, password })).status, 200);
  });

  it("rejects a multibyte password over 72 bytes at registration (400)", async () => {
    const res = await register({ ...newUser, password: `a1${EMOJI.repeat(18)}` }); // 74 bytes, 20 characters
    assert.equal(res.status, 400);
    assert.equal(res.body.details[0].field, "password");
    assert.equal(await User.countDocuments(), 0);
  });

  it("blocks the bcrypt truncation attack at login: password + extra text is rejected", async () => {
    const password = `${"Ab1".repeat(23)}xyz`; // exactly 72 bytes
    await register({ ...newUser, password });
    const attack = await login({ email: newUser.email, password: `${password}EXTRA` });
    assert.equal(attack.status, 401);
    assert.equal(attack.body.message, "Invalid email or password");
    assert.equal(findAuthCookie(attack.setCookies), null);
    assert.equal((await login({ email: newUser.email, password })).status, 200);
  });

  it("ignores non-JSON login bodies, so a cross-site HTML form can't log anyone in (CSRF)", async () => {
    await register(newUser);
    const body = JSON.stringify({ email: newUser.email, password: newUser.password });
    for (const contentType of ["text/plain", "application/x-www-form-urlencoded"]) {
      const res = await api.request("POST", "/api/auth/login", { body, headers: { "content-type": contentType } });
      assert.equal(res.status, 400, contentType);
      assert.equal(findAuthCookie(res.setCookies), null, contentType);
    }
  });

  it("logout clears the cookie even when the session has already expired", async () => {
    const expired = jwt.sign(
      { sub: "665f1c2b9a1d4e0012345678", iss: "resqlearn-api", aud: "resqlearn-web", exp: Math.floor(Date.now() / 1000) - 5 },
      TEST_JWT_SECRET
    );
    const res = await api.request("POST", "/api/auth/logout", { cookie: authCookieHeader(expired) });
    assert.equal(res.status, 200);
    assert.equal(findAuthCookie(res.setCookies)?.value, "");
  });
});

describe("login rate limiting", () => {
  it("blocks repeated failed logins for an email, without blocking other users on the same network", async () => {
    const limited = await startTestServer(createApp({ rateLimits: { login: 3 } }));
    try {
      await limited.request("POST", "/api/auth/register", { body: withConsent(newUser) });
      const attempt = (email, password = "wrongPass123") =>
        limited.request("POST", "/api/auth/login", { body: { email, password } });

      for (let i = 0; i < 3; i += 1) assert.equal((await attempt(newUser.email)).status, 401);
      const blocked = await attempt(newUser.email);
      assert.equal(blocked.status, 429);
      assert.equal(blocked.body.success, false);

      // A classmate on the same IP can still log in.
      await limited.request("POST", "/api/auth/register", { body: withConsent({ ...newUser, email: "ravi@example.com" }) });
      assert.equal((await attempt("ravi@example.com", newUser.password)).status, 200);
    } finally {
      await limited.close();
    }
  });
});
