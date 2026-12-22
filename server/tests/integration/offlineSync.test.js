import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import Lesson from "../../src/modules/learning/lesson.model.js";
import LearningModule from "../../src/modules/learning/learningModule.model.js";
import LearningProgress from "../../src/modules/progress/progress.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestInstitution, createTestUser } from "../helpers/fixtures.js";
import { startTestServer } from "../helpers/http.js";

/* Offline progress sync and saved-module bundles (issue #15) against a real database. */

let api;
const call = (method, path, cookie, body) => api.request(method, path, { cookie, body });

before(async () => {
  await startTestDb();
  api = await startTestServer(createApp({ rateLimits: { api: 100_000 } }));
});
after(async () => {
  await api?.close();
  await stopTestDb();
});
beforeEach(clearTestDb);

const makeModule = async (overrides = {}) => {
  const { user: admin } = await createTestUser(ROLES.SUPER_ADMIN);
  const module = await LearningModule.create({
    title: "Earthquake basics",
    description: "Practical steps to stay safe.",
    category: "earthquake",
    difficulty: "beginner",
    estimatedDuration: 10,
    scope: "global",
    status: "published",
    createdBy: admin._id,
    updatedBy: admin._id,
    ...overrides,
  });
  const lessons = [];
  for (const order of [1, 2]) {
    lessons.push(await Lesson.create({ module: module._id, title: `Lesson ${order}`, contentType: "text", content: "Drop, cover and hold on.", order, estimatedDuration: 5 }));
  }
  return { module, lessons };
};

const change = (id, module, lesson, action, occurredAt) => ({ id, moduleId: String(module._id), lessonId: String(lesson._id), action, occurredAt });

describe("progress sync", () => {
  it("applies offline completions, recalculates progress, and is safe to resend", async () => {
    const { module, lessons } = await makeModule();
    const { cookie } = await createTestUser(ROLES.STUDENT);
    const batch = { changes: [change("a", module, lessons[0], "complete", "2026-12-20T09:00:00.000Z"), change("b", module, lessons[1], "complete", "2026-12-20T09:05:00.000Z")] };

    const first = await call("POST", "/api/progress/sync", cookie, batch);
    assert.equal(first.status, 200, first.text);
    assert.deepEqual(first.body.results.map((r) => r.status), ["applied", "applied"]);
    assert.equal(first.body.progress[0].completionPercentage, 100);

    // The device didn't hear the answer and sends the same batch again.
    const again = await call("POST", "/api/progress/sync", cookie, batch);
    assert.deepEqual(again.body.results.map((r) => r.status), ["duplicate", "duplicate"]);
    const record = await LearningProgress.findOne({ module: module._id }).lean();
    assert.equal(record.completedLessons.length, 2, "no double counting");
  });

  it("the latest change for a lesson wins, whatever order they arrive in", async () => {
    const { module, lessons } = await makeModule();
    const { cookie } = await createTestUser(ROLES.STUDENT);
    // Marked complete online at 10:00 …
    await call("POST", "/api/progress/sync", cookie, { changes: [change("online", module, lessons[0], "complete", "2026-12-20T10:00:00.000Z")] });
    // … then an older "not completed" from a phone that was offline arrives.
    const late = await call("POST", "/api/progress/sync", cookie, { changes: [change("old", module, lessons[0], "uncomplete", "2026-12-20T08:00:00.000Z")] });
    assert.deepEqual(late.body.results, [{ id: "old", status: "stale" }]);
    let record = await LearningProgress.findOne({ module: module._id }).lean();
    assert.equal(record.completedLessons.length, 1);

    const newer = await call("POST", "/api/progress/sync", cookie, { changes: [change("new", module, lessons[0], "uncomplete", "2026-12-20T11:00:00.000Z")] });
    assert.deepEqual(newer.body.results.map((r) => r.status), ["applied"]);
    record = await LearningProgress.findOne({ module: module._id }).lean();
    assert.equal(record.completedLessons.length, 0);
    assert.equal(record.completionPercentage, 0);
  });

  it("a completion made online is newer than an older offline change for the same lesson", async () => {
    const { module, lessons } = await makeModule();
    const { cookie } = await createTestUser(ROLES.STUDENT);
    const online = await call("POST", `/api/modules/${module._id}/progress/lessons/${lessons[0]._id}`, cookie);
    assert.equal(online.status, 200, online.text);
    const res = await call("POST", "/api/progress/sync", cookie, { changes: [change("x", module, lessons[0], "uncomplete", "2020-01-01T00:00:00.000Z")] });
    assert.deepEqual(res.body.results, [{ id: "x", status: "stale" }]);
  });

  it("a device clock far in the future can't lock a lesson", async () => {
    const { module, lessons } = await makeModule();
    const { cookie } = await createTestUser(ROLES.STUDENT);
    await call("POST", "/api/progress/sync", cookie, { changes: [change("f", module, lessons[0], "complete", "2099-01-01T00:00:00.000Z")] });
    const record = await LearningProgress.findOne({ module: module._id }).lean();
    const stored = new Date(record.lessonUpdatedAt[String(lessons[0]._id)]);
    assert.ok(stored.getTime() < Date.now() + 10 * 60 * 1000, "clamped to near the server's time");
  });

  it("rejects lessons from other modules and modules of another institution", async () => {
    const { module, lessons } = await makeModule();
    const other = await makeModule({ title: "Other" });
    const school = await createTestInstitution();
    const { module: privateModule, lessons: privateLessons } = await makeModule({ title: "Private", scope: "institution", institution: school._id });
    const { cookie } = await createTestUser(ROLES.STUDENT);
    const res = await call("POST", "/api/progress/sync", cookie, {
      changes: [
        change("wrong-module", module, other.lessons[0], "complete", "2026-12-20T09:00:00.000Z"),
        change("not-mine", privateModule, privateLessons[0], "complete", "2026-12-20T09:00:00.000Z"),
        change("ok", module, lessons[0], "complete", "2026-12-20T09:00:00.000Z"),
      ],
    });
    assert.deepEqual(res.body.results.map((r) => r.status), ["rejected", "rejected", "applied"]);
    assert.equal(await LearningProgress.countDocuments({ module: privateModule._id }), 0);
  });

  it("only touches the signed-in learner's own progress", async () => {
    const { module, lessons } = await makeModule();
    const one = await createTestUser(ROLES.STUDENT);
    const two = await createTestUser(ROLES.STUDENT);
    await call("POST", "/api/progress/sync", one.cookie, { changes: [change("a", module, lessons[0], "complete", "2026-12-20T09:00:00.000Z")] });
    assert.equal(await LearningProgress.countDocuments({ user: two.user._id }), 0);
  });
});

describe("offline bundle", () => {
  it("returns the module, its lessons and the learner's progress, never cached", async () => {
    const { module } = await makeModule();
    const { cookie } = await createTestUser(ROLES.STUDENT);
    const res = await call("GET", `/api/modules/${module._id}/offline`, cookie);
    assert.equal(res.status, 200, res.text);
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(res.body.bundle.module.id, String(module._id));
    assert.equal(res.body.bundle.lessons.length, 2);
    assert.equal(res.body.bundle.progress.completionPercentage, 0);
  });

  it("is not available for drafts", async () => {
    const { module } = await makeModule({ status: "draft" });
    const { cookie } = await createTestUser(ROLES.STUDENT);
    assert.equal((await call("GET", `/api/modules/${module._id}/offline`, cookie)).status, 404);
  });
});
