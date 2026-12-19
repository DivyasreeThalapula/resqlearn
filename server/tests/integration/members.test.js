import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import Institution from "../../src/modules/institutions/institution.model.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { verifyPassword } from "../../src/utils/password.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestInstitution, createTestUser, REGISTRATION_CONSENT } from "../helpers/fixtures.js";
import { startTestServer } from "../helpers/http.js";

const person = (email) => ({ name: "Meena Iyer", email, password: "safePass123" });

let api;
let schoolA;
let schoolB;
let superAdmin;
let adminA;
let adminB;
const call = (method, path, cookie, body) => api.request(method, path, { cookie, body });
const base = (institution) => `/api/institutions/${institution._id}`;

before(async () => {
  await startTestDb();
  api = await startTestServer(createApp({ rateLimits: { api: 100_000, login: 1_000, register: 1_000 } }));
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
});

describe("adding teachers and students", () => {
  for (const [path, role] of [["teachers", ROLES.TEACHER], ["students", ROLES.STUDENT]]) {
    it(`an institution admin adds ${path}; the server sets role and institution`, async () => {
      const res = await call("POST", `${base(schoolA)}/${path}`, adminA.cookie, person(`new.${path}@a.edu`));
      assert.equal(res.status, 201);
      assert.equal(res.body.user.role, role);
      assert.equal(res.body.user.institution, String(schoolA._id));
      assert.equal(/\$2[aby]\$/.test(res.text), false, "no hash in the response");

      const stored = await User.findOne({ email: `new.${path}@a.edu` }).select("+password");
      assert.equal(await verifyPassword("safePass123", stored.password), true, "password stored hashed");
    });
  }

  it("rejects a role or institution sent by the client (400) and creates nothing", async () => {
    for (const extra of [{ role: ROLES.INSTITUTION_ADMIN }, { role: ROLES.SUPER_ADMIN }, { institution: String(schoolB._id) }, { isActive: false }]) {
      const res = await call("POST", `${base(schoolA)}/students`, adminA.cookie, { ...person("x@a.edu"), ...extra });
      assert.equal(res.status, 400, JSON.stringify(extra));
    }
    assert.equal(await User.countDocuments({ email: "x@a.edu" }), 0);
  });

  it("rejects a duplicate email (409), even one in another institution", async () => {
    await createTestUser(ROLES.STUDENT, { institution: schoolB._id, email: "taken@b.edu" });
    const res = await call("POST", `${base(schoolA)}/teachers`, adminA.cookie, person("TAKEN@b.edu"));
    assert.equal(res.status, 409);
    assert.equal(res.body.message, "An account with this email already exists");
  });

  it("validates the new user's details (400)", async () => {
    const res = await call("POST", `${base(schoolA)}/teachers`, adminA.cookie, { name: "", email: "bad", password: "short" });
    assert.equal(res.status, 400);
    assert.deepEqual([...new Set(res.body.details.map((d) => d.field))].sort(), ["email", "name", "password"]);
  });
});

describe("listing, updating, activating and deactivating", () => {
  it("lists only this institution's users of the requested role, with search, status and pagination", async () => {
    await createTestUser(ROLES.TEACHER, { institution: schoolA._id, name: "Anita Rao" });
    await createTestUser(ROLES.TEACHER, { institution: schoolA._id, name: "Bala Krishnan", isActive: false });
    await createTestUser(ROLES.STUDENT, { institution: schoolA._id, name: "Chitra Student" });
    await createTestUser(ROLES.TEACHER, { institution: schoolB._id, name: "Other School Teacher" });

    const names = async (query = "") =>
      (await call("GET", `${base(schoolA)}/teachers?${query}`, adminA.cookie)).body.users.map((u) => u.name);

    assert.deepEqual(await names(), ["Anita Rao", "Bala Krishnan"]);
    assert.deepEqual(await names("search=anita"), ["Anita Rao"]);
    assert.deepEqual(await names("status=inactive"), ["Bala Krishnan"]);
    const page = await call("GET", `${base(schoolA)}/teachers?limit=1&page=2`, adminA.cookie);
    assert.deepEqual(page.body.pagination, { page: 2, limit: 1, total: 2, totalPages: 2 });
    assert.deepEqual(page.body.users.map((u) => u.name), ["Bala Krishnan"]);
  });

  it("updates permitted profile fields", async () => {
    const { user } = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
    const res = await call("PATCH", `${base(schoolA)}/students/${user._id}`, adminA.cookie, { name: "Renamed", email: "NEW@a.edu" });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.name, "Renamed");
    assert.equal(res.body.user.email, "new@a.edu");
  });

  it("deactivates and reactivates a user; a deactivated user loses access immediately", async () => {
    const teacher = await createTestUser(ROLES.TEACHER, { institution: schoolA._id });
    const path = `${base(schoolA)}/teachers/${teacher.user._id}`;
    assert.equal((await call("GET", "/api/auth/me", teacher.cookie)).status, 200);

    assert.equal((await call("PATCH", path, adminA.cookie, { isActive: false })).body.user.isActive, false);
    assert.equal((await call("GET", "/api/auth/me", teacher.cookie)).status, 401);

    assert.equal((await call("PATCH", path, adminA.cookie, { isActive: true })).body.user.isActive, true);
    assert.equal((await call("GET", "/api/auth/me", teacher.cookie)).status, 200);
  });

  it("rejects role, institution or password changes and duplicate emails", async () => {
    const { user } = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
    await createTestUser(ROLES.STUDENT, { institution: schoolA._id, email: "used@a.edu" });
    const path = `${base(schoolA)}/students/${user._id}`;
    for (const body of [{ role: ROLES.TEACHER }, { institution: String(schoolB._id) }, { password: "newPass123" }, {}]) {
      assert.equal((await call("PATCH", path, adminA.cookie, body)).status, 400, JSON.stringify(body));
    }
    assert.equal((await call("PATCH", path, adminA.cookie, { email: "used@a.edu" })).status, 409);
    const stored = await User.findById(user._id);
    assert.equal(stored.role, ROLES.STUDENT);
    assert.equal(String(stored.institution), String(schoolA._id));
  });

  it("rejects invalid IDs (400) and users that aren't in this list (404)", async () => {
    const student = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
    assert.equal((await call("PATCH", `${base(schoolA)}/teachers/not-an-id`, adminA.cookie, { name: "X Y" })).status, 400);
    assert.equal((await call("PATCH", `${base(schoolA)}/teachers/${student.user._id}`, adminA.cookie, { name: "X Y" })).status, 404, "a student via the teachers route");
    assert.equal((await call("PATCH", `${base(schoolA)}/students/${superAdmin.user._id}`, adminA.cookie, { isActive: false })).status, 404, "super admin accounts are untouchable");
    assert.equal((await User.findById(superAdmin.user._id)).isActive, true);
  });
});

describe("institution isolation", () => {
  it("an institution admin can't open another institution by changing the URL (404)", async () => {
    for (const path of ["", "/stats", "/teachers", "/students"]) {
      assert.equal((await call("GET", `${base(schoolB)}${path}`, adminA.cookie)).status, 404, path || "/");
    }
  });

  it("can't create users under another institution", async () => {
    const res = await call("POST", `${base(schoolB)}/students`, adminA.cookie, person("intruder@a.edu"));
    assert.equal(res.status, 404);
    assert.equal(await User.countDocuments({ email: "intruder@a.edu" }), 0);
  });

  it("can't update or deactivate another institution's users, via either URL", async () => {
    const teacherB = await createTestUser(ROLES.TEACHER, { institution: schoolB._id });
    assert.equal((await call("PATCH", `${base(schoolB)}/teachers/${teacherB.user._id}`, adminA.cookie, { isActive: false })).status, 404);
    assert.equal((await call("PATCH", `${base(schoolA)}/teachers/${teacherB.user._id}`, adminA.cookie, { isActive: false })).status, 404);
    assert.equal((await User.findById(teacherB.user._id)).isActive, true);
  });

  it("can't change their own institution or role, or manage admins", async () => {
    const self = `${base(schoolA)}/admins/${adminA.user._id}`;
    assert.equal((await call("PATCH", self, adminA.cookie, { isActive: false })).status, 403);
    assert.equal((await call("POST", `${base(schoolA)}/admins`, adminA.cookie, person("second@a.edu"))).status, 403);
    assert.equal((await call("GET", `${base(schoolA)}/admins`, adminA.cookie)).status, 403);
    const stored = await User.findById(adminA.user._id);
    assert.equal(String(stored.institution), String(schoolA._id));
    assert.equal(stored.role, ROLES.INSTITUTION_ADMIN);
  });

  it("teachers and students can't use any management endpoint (403)", async () => {
    const teacher = await createTestUser(ROLES.TEACHER, { institution: schoolA._id });
    const student = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
    const requests = [
      ["GET", "/api/institutions"],
      ["GET", "/api/institutions/stats"],
      ["POST", "/api/institutions", { name: "X School", code: "XS-1", institutionType: "school" }],
      ["GET", base(schoolA)],
      ["PATCH", base(schoolA), { phone: "+91 98765 43210" }],
      ["GET", `${base(schoolA)}/stats`],
      ["GET", `${base(schoolA)}/teachers`],
      ["POST", `${base(schoolA)}/students`, person("kid@a.edu")],
      ["PATCH", `${base(schoolA)}/students/${student.user._id}`, { name: "Changed" }],
      ["GET", "/api/users"],
    ];
    for (const { cookie } of [teacher, student]) {
      for (const [method, path, body] of requests) {
        assert.equal((await call(method, path, cookie, body)).status, 403, `${method} ${path}`);
      }
    }
  });

  it("a deactivated institution admin can't use management APIs (401)", async () => {
    await User.updateOne({ _id: adminA.user._id }, { isActive: false });
    assert.equal((await call("GET", `${base(schoolA)}/teachers`, adminA.cookie)).status, 401);
  });

  it("a deactivated institution blocks its admin (403) and new users, but super admins can still manage it", async () => {
    await call("PATCH", `${base(schoolA)}/status`, superAdmin.cookie, { isActive: false });

    const blocked = await call("GET", `${base(schoolA)}/teachers`, adminA.cookie);
    assert.equal(blocked.status, 403);
    assert.match(blocked.body.message, /deactivated/);

    assert.equal((await call("GET", base(schoolA), superAdmin.cookie)).status, 200);
    assert.equal((await call("GET", `${base(schoolA)}/teachers`, superAdmin.cookie)).status, 200);
    assert.equal((await call("POST", `${base(schoolA)}/teachers`, superAdmin.cookie, person("late@a.edu"))).status, 409);

    await call("PATCH", `${base(schoolA)}/status`, superAdmin.cookie, { isActive: true });
    assert.equal((await call("GET", `${base(schoolA)}/teachers`, adminA.cookie)).status, 200);
  });
});

describe("super admins", () => {
  it("manage users in several institutions", async () => {
    assert.equal((await call("POST", `${base(schoolA)}/teachers`, superAdmin.cookie, person("t1@a.edu"))).status, 201);
    assert.equal((await call("POST", `${base(schoolB)}/students`, superAdmin.cookie, person("s1@b.edu"))).status, 201);
    const created = await User.find({ email: { $in: ["t1@a.edu", "s1@b.edu"] } }).sort({ email: 1 });
    assert.deepEqual(created.map((u) => String(u.institution)), [String(schoolB._id), String(schoolA._id)]);
  });

  it("provision and deactivate institution admins", async () => {
    const res = await call("POST", `${base(schoolB)}/admins`, superAdmin.cookie, person("second.admin@b.edu"));
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, ROLES.INSTITUTION_ADMIN);
    assert.equal(res.body.user.institution, String(schoolB._id));

    const list = await call("GET", `${base(schoolB)}/admins`, superAdmin.cookie);
    assert.equal(list.body.users.length, 2);

    const off = await call("PATCH", `${base(schoolB)}/admins/${adminB.user._id}`, superAdmin.cookie, { isActive: false });
    assert.equal(off.status, 200);
    assert.equal((await call("GET", `${base(schoolB)}/teachers`, adminB.cookie)).status, 401);
  });

  it("can't add an admin with a duplicate email (409)", async () => {
    const res = await call("POST", `${base(schoolB)}/admins`, superAdmin.cookie, person(adminA.user.email));
    assert.equal(res.status, 409);
  });

  it("list users across institutions with filters (GET /api/users)", async () => {
    await createTestUser(ROLES.TEACHER, { institution: schoolA._id });
    await createTestUser(ROLES.TEACHER, { institution: schoolB._id });

    const all = await call("GET", "/api/users?limit=100", superAdmin.cookie);
    assert.equal(all.status, 200);
    assert.equal(all.body.pagination.total, 5);

    const teachersInB = await call("GET", `/api/users?role=teacher&institution=${schoolB._id}`, superAdmin.cookie);
    assert.equal(teachersInB.body.users.length, 1);
    assert.equal(teachersInB.body.users[0].institution, String(schoolB._id));
    assert.equal((await call("GET", "/api/users?role=principal", superAdmin.cookie)).status, 400);
    assert.equal((await call("GET", "/api/users", adminA.cookie)).status, 403);
  });
});

describe("Phase 1 still holds", () => {
  it("public registration still creates an unlinked student", async () => {
    const res = await api.request("POST", "/api/auth/register", { body: { ...person("public@example.com"), ...REGISTRATION_CONSENT } });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, ROLES.STUDENT);
    assert.equal(res.body.user.institution, null);
    assert.equal(await Institution.countDocuments(), 2);
  });
});
