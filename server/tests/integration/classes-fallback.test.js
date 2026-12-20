import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import Class from "../../src/modules/classes/class.model.js";
import JoinCode from "../../src/modules/classes/joinCode.model.js";
import JoinRequest from "../../src/modules/classes/joinRequest.model.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { supportsTransactions } from "../../src/utils/transaction.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { classApi, csvOf } from "../helpers/classFixtures.js";
import { createTestInstitution, createTestUser } from "../helpers/fixtures.js";
import { startTestServer } from "../helpers/http.js";

// A standalone MongoDB (like a basic local install) cannot run transactions.
// These tests prove the rollback path never leaves half-applied changes.
let api, h, school, admin;

before(async () => {
  await startTestDb({ replSet: false });
  api = await startTestServer(createApp({ rateLimits: { api: 100_000, joinCode: 1_000 } }));
  h = classApi(api);
});
after(async () => {
  await api?.close();
  await stopTestDb();
});
beforeEach(async () => {
  await clearTestDb();
  school = await createTestInstitution();
  admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: school._id });
});

/** Makes the Nth call of Model.method fail, then restores it. */
const failNthCall = async (Model, method, n, run) => {
  const original = Model[method];
  let calls = 0;
  Model[method] = function failing(...args) {
    calls += 1;
    if (calls === n) throw new Error("simulated database failure");
    return original.apply(this, args);
  };
  try {
    return await run();
  } finally {
    Model[method] = original;
  }
};

describe("classes without transaction support", () => {
  it("detects that this standalone server can't run transactions", async () => {
    assert.equal(await supportsTransactions(), false);
  });

  it("a CSV import that fails part-way removes the accounts and class changes it made", async () => {
    await h.createClass(admin, school, { name: "Grade 8A" });
    await h.createClass(admin, school, { name: "Grade 9A" });
    const res = await failNthCall(Class, "updateOne", 2, () =>
      h.importCsv(admin, school, csvOf("Aarav Sharma,aarav@school.edu,student,Grade 8A", "Priya Nair,priya@school.edu,teacher,Grade 9A"))
    );
    assert.equal(res.status, 500);
    assert.equal(await User.countDocuments({ email: { $in: ["aarav@school.edu", "priya@school.edu"] } }), 0);
    for (const cls of await Class.find()) assert.deepEqual([cls.students.length, cls.teachers.length], [0, 0], cls.name);
  });

  it("an approval that fails part-way is undone: request pending, code unused, learner unchanged", async () => {
    const cls = await h.createClass(admin, school, { name: "Grade 8A" });
    const code = await h.createCode(admin, school, cls._id, { maxUses: 1 });
    const learner = await createTestUser(ROLES.STUDENT);
    const request = await h.requestJoin(learner, code.code);

    // The last step (adding the learner to the class) fails.
    const res = await failNthCall(Class, "updateOne", 1, () => h.approve(admin, school, request._id));
    assert.equal(res.status, 500);
    assert.equal((await JoinRequest.findById(request._id)).status, "pending");
    assert.equal((await JoinCode.findById(code._id)).usedCount, 0);
    assert.equal((await User.findById(learner.user._id)).institution, null);
    assert.equal((await Class.findById(cls._id)).students.length, 0);

    // Nothing was used up: the same request can still be approved.
    assert.equal((await h.approve(admin, school, request._id)).status, 200);
  });

  it("concurrent approvals still can't exceed the usage limit", async () => {
    const cls = await h.createClass(admin, school, { name: "Grade 8A" });
    const code = await h.createCode(admin, school, cls._id, { maxUses: 1 });
    const learners = [await createTestUser(ROLES.STUDENT), await createTestUser(ROLES.STUDENT)];
    const requests = [];
    for (const l of learners) requests.push(await h.requestJoin(l, code.code));

    const results = await Promise.all(requests.map((r) => h.approve(admin, school, r._id)));
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await JoinCode.findById(code._id)).usedCount, 1);
    assert.equal((await Class.findById(cls._id)).students.length, 1);
    assert.equal(await JoinRequest.countDocuments({ status: "pending" }), 1, "the refused request stays pending");
  });
});
