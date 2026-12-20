import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import Class from "../../src/modules/classes/class.model.js";
import JoinCode from "../../src/modules/classes/joinCode.model.js";
import JoinRequest from "../../src/modules/classes/joinRequest.model.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { classApi, csvOf } from "../helpers/classFixtures.js";
import { createTestInstitution, createTestUser } from "../helpers/fixtures.js";
import { startTestServer } from "../helpers/http.js";

// A one-node replica set supports transactions, like MongoDB Atlas.
let api, h;
let schoolA, schoolB, superAdmin, adminA, adminB, teacherA, teacherA2, studentA, studentB;

before(async () => {
  await startTestDb({ replSet: true });
  api = await startTestServer(createApp({ rateLimits: { api: 100_000, login: 1_000, joinCode: 1_000 } }));
  h = classApi(api);
});
after(async () => {
  await api?.close();
  await stopTestDb();
});
beforeEach(async () => {
  await clearTestDb();
  schoolA = await createTestInstitution({ name: "School A" });
  schoolB = await createTestInstitution({ name: "School B" });
  superAdmin = await createTestUser(ROLES.SUPER_ADMIN);
  adminA = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: schoolA._id });
  adminB = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: schoolB._id });
  teacherA = await createTestUser(ROLES.TEACHER, { institution: schoolA._id });
  teacherA2 = await createTestUser(ROLES.TEACHER, { institution: schoolA._id });
  studentA = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
  studentB = await createTestUser(ROLES.STUDENT, { institution: schoolB._id });
});

const ids = (list) => list.map((x) => String(x._id ?? x)).sort();

describe("classes: create, read, update, archive", () => {
  it("an admin creates a class; names are unique per academic year", async () => {
    const cls = await h.createClass(adminA, schoolA, { name: "Grade 8A", teachers: [String(teacherA.user._id)], students: [String(studentA.user._id)] });
    assert.equal(cls.status, "active");
    const dup = await h.call("POST", h.base(schoolA), adminA.cookie, { name: "Grade 8A", gradeOrYear: "8", academicYear: "2026-2027" });
    assert.equal(dup.status, 409);
    await h.createClass(adminA, schoolA, { name: "Grade 8A", academicYear: "2027-2028" });
    assert.equal(await Class.countDocuments({ institution: schoolA._id }), 2);
  });

  it("refuses people from another institution or with the wrong role (400)", async () => {
    for (const body of [{ teachers: [String(studentA.user._id)] }, { students: [String(studentB.user._id)] }]) {
      const res = await h.call("POST", h.base(schoolA), adminA.cookie, { name: "Mixed", gradeOrYear: "8", academicYear: "2026-2027", ...body });
      assert.equal(res.status, 400, JSON.stringify(body));
    }
    assert.equal(await Class.countDocuments(), 0);
  });

  it("D4: a student can't be in two active classes in one academic year", async () => {
    await h.createClass(adminA, schoolA, { name: "8A", students: [String(studentA.user._id)] });
    const res = await h.call("POST", h.base(schoolA), adminA.cookie, { name: "8B", gradeOrYear: "8", academicYear: "2026-2027", students: [String(studentA.user._id)] });
    assert.equal(res.status, 409);
    await h.createClass(adminA, schoolA, { name: "9A", academicYear: "2027-2028", students: [String(studentA.user._id)] });
  });

  it("D4 also holds when an archived class is reactivated or a class changes academic year", async () => {
    const a = await h.createClass(adminA, schoolA, { name: "8A", students: [String(studentA.user._id)] });
    assert.equal((await h.call("POST", `${h.base(schoolA)}/${a._id}/archive`, adminA.cookie)).status, 200);
    await h.createClass(adminA, schoolA, { name: "8B", students: [String(studentA.user._id)] });

    const reactivate = await h.call("PATCH", `${h.base(schoolA)}/${a._id}`, adminA.cookie, { status: "active" });
    assert.equal(reactivate.status, 409);
    assert.equal((await Class.findById(a._id)).status, "archived");

    const later = await h.createClass(adminA, schoolA, { name: "9A", academicYear: "2027-2028", students: [String(studentA.user._id)] });
    const moveYear = await h.call("PATCH", `${h.base(schoolA)}/${later._id}`, adminA.cookie, { academicYear: "2026-2027" });
    assert.equal(moveYear.status, 409);
    assert.equal((await Class.findById(later._id)).academicYear, "2027-2028");
  });

  it("teachers see only their own classes; other institutions get 404, students 403", async () => {
    const mine = await h.createClass(adminA, schoolA, { name: "Mine", teachers: [String(teacherA.user._id)] });
    const other = await h.createClass(adminA, schoolA, { name: "Other", teachers: [String(teacherA2.user._id)] });

    const list = await h.call("GET", h.base(schoolA), teacherA.cookie);
    console.log(list.status, list.text);
    console.log("TEACHER LIST RESPONSE:", list.status, list.text);
    assert.deepEqual(list.body.data.map((c) => c.name), ["Mine"]);
    assert.equal((await h.call("GET", `${h.base(schoolA)}/${mine._id}`, teacherA.cookie)).status, 200);
    assert.equal((await h.call("GET", `${h.base(schoolA)}/${other._id}`, teacherA.cookie)).status, 404);
    assert.equal((await h.call("PATCH", `${h.base(schoolA)}/${mine._id}`, teacherA.cookie, { name: "Renamed" })).status, 403);

    assert.equal((await h.call("GET", h.base(schoolA), adminB.cookie)).status, 404);
    assert.equal((await h.call("GET", `${h.base(schoolA)}/${mine._id}`, adminB.cookie)).status, 404);
    assert.equal((await h.call("GET", h.base(schoolA), studentA.cookie)).status, 403);
    assert.equal((await h.call("GET", h.base(schoolA), superAdmin.cookie)).body.data.length, 2);
  });

  it("an admin renames, archives and moves students between classes", async () => {
    const a = await h.createClass(adminA, schoolA, { name: "8A", students: [String(studentA.user._id)] });
    const b = await h.createClass(adminA, schoolA, { name: "8B" });

    const renamed = await h.call("PATCH", `${h.base(schoolA)}/${b._id}`, adminA.cookie, { name: "8B (Science)" });
    assert.equal(renamed.body.data.name, "8B (Science)");

    const moved = await h.call("POST", `${h.base(schoolA)}/${a._id}/move-student`, adminA.cookie, {
      studentId: String(studentA.user._id), targetClassId: String(b._id),
    });
    assert.equal(moved.status, 200, moved.text);
    assert.deepEqual(ids((await Class.findById(a._id)).students), []);
    assert.deepEqual(ids((await Class.findById(b._id)).students), [String(studentA.user._id)]);

    const archived = await h.call("POST", `${h.base(schoolA)}/${a._id}/archive`, adminA.cookie);
    assert.equal(archived.body.data.status, "archived");
    const intoArchived = await h.call("POST", `${h.base(schoolA)}/${b._id}/move-student`, adminA.cookie, {
      studentId: String(studentA.user._id), targetClassId: String(a._id),
    });
    assert.equal(intoArchived.status, 409);
  });
});

describe("CSV import", () => {
  beforeEach(async () => {
    await h.createClass(adminA, schoolA, { name: "Grade 8A" });
    await h.createClass(adminA, schoolA, { name: "Grade 9A" });
  });

  it("preview lists every row's problems and writes nothing", async () => {
    const res = await h.importCsv(adminA, schoolA, csvOf(
      "Aarav Sharma,aarav@school.edu,student,Grade 8A",
      "Bad,not-an-email,student,Grade 8A",
      `Taken,${studentA.user.email},student,Grade 8A`,
      "Nope,nope@school.edu,student,Grade 12Z",
    ), "/import/preview");
    assert.equal(res.status, 200, res.text);
    assert.deepEqual([res.body.data.validCount, res.body.data.errorCount], [1, 3]);
    assert.deepEqual(res.body.data.errors.map((e) => e.row), [3, 4, 5]);
    assert.equal(await User.countDocuments({ email: "aarav@school.edu" }), 0);
  });

  it("imports every row, or none when any row is invalid", async () => {
    const bad = await h.importCsv(adminA, schoolA, csvOf(
      "Aarav Sharma,aarav@school.edu,student,Grade 8A",
      "Nope,nope@school.edu,student,Grade 12Z",
    ));
    assert.equal(bad.status, 400);
    assert.equal(await User.countDocuments({ email: { $in: ["aarav@school.edu", "nope@school.edu"] } }), 0);

    const ok = await h.importCsv(adminA, schoolA, csvOf(
      "Aarav Sharma,aarav@school.edu,student,Grade 8A",
      "Priya Nair,priya@school.edu,teacher,grade 9a",
    ));
    assert.equal(ok.status, 201, ok.text);
    assert.equal(ok.body.data.importedCount, 2);
    assert.match(ok.body.data.csv, /^name,email,role,class,temporaryPassword\n/);

    const aarav = await User.findOne({ email: "aarav@school.edu" });
    assert.deepEqual([aarav.role, String(aarav.institution), aarav.mustChangePassword], ["student", String(schoolA._id), true]);
    const g8 = await Class.findOne({ name: "Grade 8A" });
    const g9 = await Class.findOne({ name: "Grade 9A" });
    assert.deepEqual(ids(g8.students), [String(aarav._id)]);
    assert.equal(g9.teachers.length, 1);

    // The temporary password works once, and must then be changed.
    const tempPassword = ok.body.data.users.find((u) => u.email === "aarav@school.edu").temporaryPassword;
    const login = await h.call("POST", "/api/auth/login", undefined, { email: "aarav@school.edu", password: tempPassword });
    assert.equal(login.status, 200);
    assert.equal(login.body.user.mustChangePassword, true);
  });

  it("a failure part-way leaves no accounts and no class changes (transaction)", async () => {
    const original = Class.updateOne;
    let calls = 0;
    Class.updateOne = function failSecondClassUpdate(...args) {
      calls += 1;
      if (calls === 2) throw new Error("simulated database failure");
      return original.apply(this, args);
    };
    let res;
    try {
      res = await h.importCsv(adminA, schoolA, csvOf(
        "Aarav Sharma,aarav@school.edu,student,Grade 8A",
        "Priya Nair,priya@school.edu,teacher,Grade 9A",
      ));
    } finally {
      Class.updateOne = original;
    }
    assert.equal(res.status, 500);
    assert.equal(await User.countDocuments({ email: { $in: ["aarav@school.edu", "priya@school.edu"] } }), 0);
    for (const cls of await Class.find({ institution: schoolA._id })) {
      assert.deepEqual([cls.students.length, cls.teachers.length], [0, 0], cls.name);
    }
  });

  it("D4: refuses a class name used by two active classes in different academic years", async () => {
    await h.createClass(adminA, schoolA, { name: "Grade 8A", academicYear: "2027-2028" });
    const csv = csvOf("Aarav Sharma,aarav@school.edu,student,Grade 8A");
    // The preview names the problem on the row; importing is refused and writes nothing.
    const preview = await h.importCsv(adminA, schoolA, csv, "/import/preview");
    assert.equal(preview.status, 200, preview.text);
    assert.match(preview.body.data.errors[0].messages[0], /More than one active class is called "Grade 8A"/);
    assert.equal((await h.importCsv(adminA, schoolA, csv)).status, 400);
    assert.equal(await User.countDocuments({ email: "aarav@school.edu" }), 0);
  });

  it("D4: a file can't put the same student in two classes", async () => {
    const res = await h.importCsv(adminA, schoolA, csvOf(
      "Aarav Sharma,aarav@school.edu,student,Grade 8A",
      "Aarav Sharma,AARAV@school.edu,student,Grade 9A",
    ));
    assert.equal(res.status, 400);
    assert.equal(await User.countDocuments({ email: "aarav@school.edu" }), 0);
  });

  it("only admins of this institution can import", async () => {
    const csv = csvOf("Aarav Sharma,aarav@school.edu,student,Grade 8A");
    assert.equal((await h.importCsv(teacherA, schoolA, csv)).status, 403);
    assert.equal((await h.importCsv(adminB, schoolA, csv)).status, 404);
    assert.equal(await User.countDocuments({ email: "aarav@school.edu" }), 0);
  });
});

describe("join codes, requests and approval", () => {
  let cls, learner, learner2;
  beforeEach(async () => {
    cls = await h.createClass(adminA, schoolA, { name: "Grade 8A" });
    learner = await createTestUser(ROLES.STUDENT); // public learner, no institution yet
    learner2 = await createTestUser(ROLES.STUDENT);
  });

  const state = async (code, request) => ({
    usedCount: (await JoinCode.findById(code._id)).usedCount,
    request: (await JoinRequest.findById(request._id)).status,
    inClass: (await Class.findById(cls._id)).students.map(String),
  });

  it("approving adds a public learner to the class and the institution, and uses one place", async () => {
    const code = await h.createCode(adminA, schoolA, cls._id);
    const request = await h.requestJoin(learner, code.code.toLowerCase());
    const res = await h.approve(adminA, schoolA, request._id);
    assert.equal(res.status, 200, res.text);
    assert.equal(res.body.data.status, "approved");
    assert.deepEqual(await state(code, request), { usedCount: 1, request: "approved", inClass: [String(learner.user._id)] });
    assert.equal(String((await User.findById(learner.user._id)).institution), String(schoolA._id));
  });

  it("can't create a code that has already expired", async () => {
    const res = await h.call("POST", `${h.base(schoolA)}/${cls._id}/join-codes`, adminA.cookie, {
      expiresAt: new Date(Date.now() - 60_000).toISOString(), maxUses: 5,
    });
    assert.equal(res.status, 400);
  });

  it("an expired code can't be used to ask to join", async () => {
    const code = await h.createCode(adminA, schoolA, cls._id);
    await JoinCode.updateOne({ _id: code._id }, { expiresAt: new Date(Date.now() - 1000) });
    const res = await h.call("POST", "/api/classes/join", learner.cookie, { code: code.code });
    assert.equal(res.status, 409);
    assert.match(res.body.message, /expired/);
  });

  it("expiry is checked again at approval: a request made before expiry can't be approved after it", async () => {
    const code = await h.createCode(adminA, schoolA, cls._id);
    const request = await h.requestJoin(learner, code.code);
    await JoinCode.updateOne({ _id: code._id }, { expiresAt: new Date(Date.now() - 1000) });

    const res = await h.approve(adminA, schoolA, request._id);
    assert.equal(res.status, 409);
    assert.match(res.body.message, /expired/);
    assert.deepEqual(await state(code, request), { usedCount: 0, request: "pending", inClass: [] });
    assert.equal((await User.findById(learner.user._id)).institution, null);
  });

  it("the usage limit is enforced at approval", async () => {
    const code = await h.createCode(adminA, schoolA, cls._id, { maxUses: 1 });
    const first = await h.requestJoin(learner, code.code);
    const second = await h.requestJoin(learner2, code.code);

    assert.equal((await h.approve(adminA, schoolA, first._id)).status, 200);
    const res = await h.approve(adminA, schoolA, second._id);
    assert.equal(res.status, 409);
    assert.match(res.body.message, /maximum number of uses/);
    assert.deepEqual(await state(code, second), { usedCount: 1, request: "pending", inClass: [String(learner.user._id)] });
  });

  it("concurrent approvals can't exceed the usage limit", async () => {
    const code = await h.createCode(adminA, schoolA, cls._id, { maxUses: 1 });
    const requests = [await h.requestJoin(learner, code.code), await h.requestJoin(learner2, code.code)];

    const results = await Promise.all(requests.map((r) => h.approve(adminA, schoolA, r._id)));
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await JoinCode.findById(code._id)).usedCount, 1);
    assert.equal((await Class.findById(cls._id)).students.length, 1);
    assert.equal(await JoinRequest.countDocuments({ status: "approved" }), 1);
  });

  it("approving the same request twice at once applies it once", async () => {
    const code = await h.createCode(adminA, schoolA, cls._id);
    const request = await h.requestJoin(learner, code.code);
    const results = await Promise.all([h.approve(adminA, schoolA, request._id), h.approve(adminA, schoolA, request._id)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.deepEqual(await state(code, request), { usedCount: 1, request: "approved", inClass: [String(learner.user._id)] });
  });

  it("D4 is checked at approval and nothing changes when it fails", async () => {
    const code = await h.createCode(adminA, schoolA, cls._id);
    const request = await h.requestJoin(learner, code.code);
    const other = await h.createClass(adminA, schoolA, { name: "Grade 8B" });
    await Class.updateOne({ _id: other._id }, { $addToSet: { students: learner.user._id } }); // joined another class meanwhile

    const res = await h.approve(adminA, schoolA, request._id);
    assert.equal(res.status, 409);
    assert.deepEqual(await state(code, request), { usedCount: 0, request: "pending", inClass: [] });
  });

  it("a student of another institution can't use the code (and isn't moved)", async () => {
    const code = await h.createCode(adminA, schoolA, cls._id);
    const res = await h.call("POST", "/api/classes/join", studentB.cookie, { code: code.code });
    assert.equal(res.status, 404);
    assert.equal(String((await User.findById(studentB.user._id)).institution), String(schoolB._id));
  });

  it("only this institution's admins approve", async () => {
    const code = await h.createCode(adminA, schoolA, cls._id);
    const request = await h.requestJoin(learner, code.code);
    assert.equal((await h.approve(teacherA, schoolA, request._id)).status, 403);
    assert.equal((await h.approve(adminB, schoolA, request._id)).status, 404);
    assert.equal((await h.approve(adminB, schoolB, request._id)).status, 404);
    assert.deepEqual(await state(code, request), { usedCount: 0, request: "pending", inClass: [] });
  });
});
