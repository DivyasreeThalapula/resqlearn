import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import LearningModule from "../../src/modules/learning/learningModule.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestUser } from "../helpers/fixtures.js";
import { startTestServer } from "../helpers/http.js";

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

describe("languages", () => {
  it("the preference is saved on the account and comes back after signing in again", async () => {
    const { cookie } = await createTestUser(ROLES.STUDENT);
    const saved = await call("PATCH", "/api/auth/preferences", cookie, { language: "en", dataSaver: true });
    assert.equal(saved.status, 200, saved.text);
    const me = await call("GET", "/api/auth/me", cookie);
    assert.deepEqual(me.body.user.preferences, { language: "en", dataSaver: true });
    assert.equal((await call("PATCH", "/api/auth/preferences", cookie, { language: "xx" })).status, 400);
  });

  it("modules are filtered by language; content without one counts as English", async () => {
    const { user: admin } = await createTestUser(ROLES.SUPER_ADMIN);
    const base = { description: "Practical steps to stay safe.", category: "fire", difficulty: "beginner", estimatedDuration: 10, scope: "global", status: "published", createdBy: admin._id, updatedBy: admin._id };
    await LearningModule.create({ ...base, title: "Tagged English", language: "en" });
    // Written straight to the collection, like modules created before languages existed.
    await LearningModule.collection.insertOne({ ...base, title: "Legacy module", titleKey: "legacy module", createdAt: new Date(), updatedAt: new Date() });

    const learner = await createTestUser(ROLES.STUDENT);
    const english = await call("GET", "/api/modules?language=en", learner.cookie);
    assert.equal(english.status, 200, english.text);
    assert.deepEqual(english.body.modules.map((m) => [m.title, m.language]).sort(), [["Legacy module", "en"], ["Tagged English", "en"]]);
    assert.equal((await call("GET", "/api/modules?language=hi", learner.cookie)).status, 400, "only available languages");
  });
});
