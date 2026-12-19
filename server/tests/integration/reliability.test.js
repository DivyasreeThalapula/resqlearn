import "../helpers/testEnv.js";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { Writable } from "node:stream";
import jwt from "jsonwebtoken";
import createApp from "../../src/app.js";
import { createLogger } from "../../src/config/logger.js";
import Institution from "../../src/modules/institutions/institution.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestInstitution, createTestUser, REGISTRATION_CONSENT, TEST_PASSWORD } from "../helpers/fixtures.js";
import { authCookieHeader, findAuthCookie, startTestServer } from "../helpers/http.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A logger that writes every line (at all levels) into memory. */
const captureLogs = () => {
  const lines = [];
  const destination = new Writable({
    write(chunk, encoding, callback) {
      lines.push(chunk.toString());
      callback();
    },
  });
  return { logger: createLogger({ level: "trace", destination }), text: () => lines.join(""), entries: () => lines.map((l) => JSON.parse(l)) };
};

let servers = [];
const startApp = async (options) => {
  const server = await startTestServer(createApp(options));
  servers.push(server);
  return server;
};

before(() => startTestDb());
after(() => stopTestDb());
beforeEach(() => clearTestDb());
afterEach(async () => {
  await Promise.all(servers.map((s) => s.close()));
  servers = [];
});

describe("rate limits on a shared school network", () => {
  it("40 signed-in students on one IP address use the app normally", async () => {
    const api = await startApp({ rateLimits: { user: 5, anonymous: 5 } });
    const school = await createTestInstitution();
    const students = await Promise.all(
      Array.from({ length: 40 }, () => createTestUser(ROLES.STUDENT, { institution: school._id }))
    );
    for (const { cookie } of students) {
      for (let i = 0; i < 3; i += 1) {
        const res = await api.request("GET", "/api/auth/me", { cookie });
        assert.equal(res.status, 200);
      }
    }
  });

  it("one user going over their limit gets 429; others on the same IP are unaffected", async () => {
    const api = await startApp({ rateLimits: { user: 5, anonymous: 5 } });
    const busy = await createTestUser(ROLES.STUDENT);
    const other = await createTestUser(ROLES.STUDENT);

    for (let i = 0; i < 5; i += 1) assert.equal((await api.request("GET", "/api/auth/me", { cookie: busy.cookie })).status, 200);
    const limited = await api.request("GET", "/api/auth/me", { cookie: busy.cookie });
    assert.equal(limited.status, 429);
    assert.equal(limited.body.success, false);
    assert.equal(limited.body.requestId, limited.headers.get("x-request-id"), "429s carry the request ID too");

    assert.equal((await api.request("GET", "/api/auth/me", { cookie: other.cookie })).status, 200);
    assert.equal((await api.request("GET", "/api/modules")).status, 401, "signed-out traffic has its own limit");
  });

  it("signed-out requests are limited per IP, and a forged cookie counts as signed out", async () => {
    const api = await startApp({ rateLimits: { user: 100, anonymous: 3 } });
    for (let i = 0; i < 3; i += 1) assert.equal((await api.request("GET", "/api/modules")).status, 401);
    assert.equal((await api.request("GET", "/api/modules")).status, 429);

    const { user } = await createTestUser(ROLES.STUDENT);
    const forged = jwt.sign({ ver: 0 }, "attacker-secret-attacker-secret-attacker", {
      subject: String(user._id), issuer: "resqlearn-api", audience: "resqlearn-web", expiresIn: 60,
    });
    assert.equal((await api.request("GET", "/api/auth/me", { cookie: authCookieHeader(forged) })).status, 429);

    const real = await createTestUser(ROLES.STUDENT);
    assert.equal((await api.request("GET", "/api/auth/me", { cookie: real.cookie })).status, 200, "real sessions still work");
  });

  it("the health check is never limited", async () => {
    const api = await startApp({ rateLimits: { user: 1, anonymous: 1 } });
    for (let i = 0; i < 10; i += 1) assert.equal((await api.request("GET", "/api/health")).status, 200);
  });
});

describe("request IDs", () => {
  it("every response has one, and error responses repeat it so users can quote it", async () => {
    const api = await startApp({ rateLimits: { api: 1_000 } });
    const ok = await api.request("GET", "/api/health");
    assert.match(ok.headers.get("x-request-id"), UUID);

    const notFound = await api.request("GET", "/api/no-such-route");
    assert.equal(notFound.status, 404);
    assert.match(notFound.headers.get("x-request-id"), UUID);
    assert.equal(notFound.body.requestId, notFound.headers.get("x-request-id"));

    const unauthorized = await api.request("GET", "/api/auth/me");
    assert.equal(unauthorized.body.requestId, unauthorized.headers.get("x-request-id"));
    assert.notEqual(unauthorized.body.requestId, notFound.body.requestId, "each request gets its own ID");
  });

  it("reuses a valid incoming ID and replaces a malformed one", async () => {
    const api = await startApp({ rateLimits: { api: 1_000 } });
    const reused = await api.request("GET", "/api/health", { headers: { "x-request-id": "proxy-abc-123" } });
    assert.equal(reused.headers.get("x-request-id"), "proxy-abc-123");

    const replaced = await api.request("GET", "/api/health", { headers: { "x-request-id": "not ok; injected" } });
    assert.match(replaced.headers.get("x-request-id"), UUID);
  });
});

describe("logs", () => {
  it("never contain passwords, tokens, cookies or temporary passwords", async () => {
    const logs = captureLogs();
    const api = await startApp({ logger: logs.logger, rateLimits: { api: 1_000, login: 1_000, register: 1_000 } });

    const registered = await api.request("POST", "/api/auth/register", {
      body: { name: "Asha Rao", email: "asha@example.com", password: "registerPass111", ...REGISTRATION_CONSENT },
    });
    assert.equal(registered.status, 201);
    const login = await api.request("POST", "/api/auth/login", {
      body: { email: "asha@example.com", password: "registerPass111" },
    });
    const token = findAuthCookie(login.setCookies).value;
    const cookie = authCookieHeader(token);
    const changed = await api.request("PATCH", "/api/auth/password", {
      cookie, body: { currentPassword: "registerPass111", newPassword: "changedPass222" },
    });
    assert.equal(changed.status, 200);
    const newToken = findAuthCookie(changed.setCookies).value;
    await api.request("POST", "/api/auth/login", { body: { email: "asha@example.com", password: "wrongGuess333" } });

    const school = await createTestInstitution();
    const admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: school._id });
    const { user: teacher } = await createTestUser(ROLES.TEACHER, { institution: school._id });
    const reset = await api.request("POST", `/api/institutions/${school._id}/teachers/${teacher._id}/reset-password`, {
      cookie: admin.cookie,
    });
    assert.equal(reset.status, 200);

    const text = logs.text();
    assert.equal(logs.entries().length, 5, "all five requests were logged");
    for (const secret of [
      "registerPass111", "changedPass222", "wrongGuess333", TEST_PASSWORD,
      token, newToken, reset.body.temporaryPassword, "resq_token",
    ]) {
      assert.equal(text.includes(secret), false, `log contains ${secret.slice(0, 12)}…`);
    }
    assert.equal(/\$2[aby]\$/.test(text), false, "no password hashes");
    for (const entry of logs.entries().filter((e) => e.req)) {
      assert.deepEqual(Object.keys(entry.req).sort(), ["id", "method", "url"], "only method, URL and ID per request");
    }
  });

  it("server errors are logged with their stack trace and request ID; the client gets a generic message", async () => {
    const logs = captureLogs();
    const api = await startApp({ logger: logs.logger, rateLimits: { api: 1_000 } });
    const school = await createTestInstitution();
    const teacher = await createTestUser(ROLES.TEACHER, { institution: school._id });

    const original = Institution.findById;
    Institution.findById = () => {
      throw new Error("simulated database failure");
    };
    let res;
    try {
      res = await api.request("GET", "/api/auth/me", { cookie: teacher.cookie });
    } finally {
      Institution.findById = original;
    }

    assert.equal(res.status, 500);
    assert.equal(res.body.message, "Internal server error");
    const requestId = res.headers.get("x-request-id");
    assert.equal(res.body.requestId, requestId);

    const errorEntry = logs.entries().find((e) => e.msg === "Request failed with a server error");
    assert.ok(errorEntry, "an error-level entry was written");
    assert.match(errorEntry.err.stack, /simulated database failure/);
    assert.equal(errorEntry.req.id, requestId);
  });
});
