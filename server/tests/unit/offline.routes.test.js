import "../helpers/testEnv.js";
import { after, afterEach, before, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import { signAccessToken } from "../../src/modules/auth/auth.tokens.js";
import LearningModule from "../../src/modules/learning/learningModule.model.js";
import User from "../../src/modules/users/user.model.js";
import { progressSyncSchema } from "../../src/modules/progress/progress.schemas.js";
import { authCookieHeader, startTestServer } from "../helpers/http.js";

/*
 * Offline support (issue #15) at the HTTP level, with the database stubbed.
 * The sync rules themselves (applied / duplicate / stale, recalculation,
 * certificates) are checked against a real database in
 * tests/integration/offlineSync.test.js.
 */

const query = (value) => {
  const promise = Promise.resolve(value);
  promise.select = () => query(value);
  promise.lean = () => Promise.resolve(value);
  return promise;
};

const STUDENT_ID = "665f1c2b9a1d4e0012345611";
const student = { _id: STUDENT_ID, name: "Ravi", email: "ravi@example.com", role: "student", institution: null, isActive: true, tokenVersion: 0, mustChangePassword: false };
const cookie = authCookieHeader(signAccessToken(STUDENT_ID, 0));
const change = (extra = {}) => ({
  id: "c1",
  moduleId: "665f1c2b9a1d4e0012345621",
  lessonId: "665f1c2b9a1d4e0012345631",
  action: "complete",
  occurredAt: "2026-12-20T09:00:00.000Z",
  ...extra,
});

let api;
before(async () => {
  api = await startTestServer(createApp({ rateLimits: { api: 10_000 } }));
});
after(() => api?.close());
afterEach(() => mock.restoreAll());

describe("API responses are never stored by browsers or shared caches", () => {
  it("every /api answer says no-store, signed in or not", async () => {
    mock.method(User, "findById", () => query(student));
    for (const res of [
      await api.request("GET", "/api/auth/me", { cookie }),
      await api.request("GET", "/api/auth/me"),
      await api.request("GET", "/api/health"),
      await api.request("POST", "/api/progress/sync", { cookie, body: { changes: [] } }),
    ]) {
      assert.equal(res.headers.get("cache-control"), "no-store");
    }
  });
});

describe("POST /api/progress/sync", () => {
  it("needs a session", async () => {
    assert.equal((await api.request("POST", "/api/progress/sync", { body: { changes: [change()] } })).status, 401);
  });

  it("rejects malformed batches before touching any data", async () => {
    mock.method(User, "findById", () => query(student));
    const findOne = mock.method(LearningModule, "findOne", () => query(null));
    for (const body of [{ changes: [] }, { changes: [change({ action: "delete" })] }, { changes: [change({ occurredAt: "yesterday" })] }, { changes: [change({ moduleId: "x" })] }]) {
      assert.equal((await api.request("POST", "/api/progress/sync", { cookie, body })).status, 400);
    }
    assert.equal(findOne.mock.callCount(), 0);
  });

  it("does not apply changes for modules the learner can't see, and says so per change", async () => {
    mock.method(User, "findById", () => query(student));
    const findOne = mock.method(LearningModule, "findOne", () => query(null));
    const res = await api.request("POST", "/api/progress/sync", { cookie, body: { changes: [change(), change({ id: "c2", action: "uncomplete" })] } });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.results, [
      { id: "c1", status: "rejected", reason: "not_available" },
      { id: "c2", status: "rejected", reason: "not_available" },
    ]);
    assert.deepEqual(res.body.progress, []);
    // The visibility rules are part of the lookup, and the module is looked up once.
    assert.equal(findOne.mock.callCount(), 1);
    assert.ok(JSON.stringify(findOne.mock.calls[0].arguments[0]).includes("$and"));
  });

  it("is only for learners (admins have no progress)", async () => {
    mock.method(User, "findById", () => query({ ...student, role: "institution_admin" }));
    assert.equal((await api.request("POST", "/api/progress/sync", { cookie, body: { changes: [change()] } })).status, 403);
  });
});

describe("progressSyncSchema", () => {
  it("accepts up to 200 changes and no more", () => {
    const many = (n) => ({ changes: Array.from({ length: n }, (_, i) => change({ id: `c${i}` })) });
    assert.equal(progressSyncSchema.safeParse(many(200)).success, true);
    assert.equal(progressSyncSchema.safeParse(many(201)).success, false);
  });
});

describe("GET /api/modules/:id/offline", () => {
  it("answers 404 for a module the learner can't see", async () => {
    mock.method(User, "findById", () => query(student));
    mock.method(LearningModule, "findOne", () => query(null));
    const res = await api.request("GET", "/api/modules/665f1c2b9a1d4e0012345621/offline", { cookie });
    assert.equal(res.status, 404);
    assert.equal(res.headers.get("cache-control"), "no-store");
  });
});
