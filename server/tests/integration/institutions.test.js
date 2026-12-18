import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import Institution from "../../src/modules/institutions/institution.model.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { verifyPassword } from "../../src/utils/password.js";
import { supportsTransactions } from "../../src/utils/transaction.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestInstitution, createTestUser } from "../helpers/fixtures.js";
import { startTestServer } from "../helpers/http.js";

const newInstitution = { name: "Government High School", code: "ghs-hyd-01", institutionType: "school" };
const newAdmin = { name: "Ravi Kumar", email: "ravi@ghs.edu.in", password: "safePass123" };

let api;
let superAdmin;
const call = (method, path, cookie, body) => api.request(method, path, { cookie, body });

before(async () => {
  await startTestDb({ replSet: true }); // transactions need a replica set, like Atlas
  api = await startTestServer(createApp({ rateLimits: { api: 100_000, login: 1_000, register: 1_000 } }));
});
after(async () => {
  await api?.close();
  await stopTestDb();
});
beforeEach(async () => {
  await clearTestDb();
  superAdmin = await createTestUser(ROLES.SUPER_ADMIN);
});

describe("POST /api/institutions", () => {
  it("lets a super admin create an institution, normalising name and code", async () => {
    const res = await call("POST", "/api/institutions", superAdmin.cookie, {
      ...newInstitution,
      name: "  Government   High School ",
      address: { city: "Hyderabad" },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.institution.name, "Government High School");
    assert.equal(res.body.institution.code, "GHS-HYD-01");
    assert.equal(res.body.institution.isActive, true);
    assert.equal(res.body.institution.address.city, "Hyderabad");
    assert.equal(res.body.institution.createdBy, undefined, "internal reference not exposed");
    assert.equal(res.body.admin, undefined);

    const stored = await Institution.findById(res.body.institution.id);
    assert.equal(String(stored.createdBy), String(superAdmin.user._id));
  });

  it("detects that the replica set supports transactions (as Atlas does)", async () => {
    assert.equal(await supportsTransactions(), true);
  });

  it("creates the institution and its administrator together", async () => {
    const res = await call("POST", "/api/institutions", superAdmin.cookie, { ...newInstitution, admin: newAdmin });
    assert.equal(res.status, 201);
    assert.equal(res.body.admin.role, ROLES.INSTITUTION_ADMIN);
    assert.equal(res.body.admin.institution, res.body.institution.id);
    assert.equal(/\$2[aby]\$/.test(res.text), false, "no hash in the response");
    assert.equal(res.text.includes(newAdmin.password), false);

    const stored = await User.findOne({ email: newAdmin.email }).select("+password");
    assert.match(stored.password, /^\$2[aby]\$12\$/);
    assert.equal(await verifyPassword(newAdmin.password, stored.password), true);

    const login = await api.request("POST", "/api/auth/login", { body: { email: newAdmin.email, password: newAdmin.password } });
    assert.equal(login.status, 200, "the new admin can log in");
    assert.equal(login.body.user.mustChangePassword, true, "and must replace the password the super admin chose");
  });

  it("rolls back the institution if the administrator can't be saved (transaction)", async () => {
    const originalCreate = User.create;
    User.create = async () => {
      throw new Error("simulated failure while saving the admin");
    };
    try {
      const res = await call("POST", "/api/institutions", superAdmin.cookie, { ...newInstitution, admin: newAdmin });
      assert.equal(res.status, 500);
      assert.equal(res.body.message, "Internal server error");
    } finally {
      User.create = originalCreate;
    }
    assert.equal(await Institution.countDocuments(), 0, "no half-created institution");
  });

  it("rejects a duplicate code, whatever its letter case (409)", async () => {
    await call("POST", "/api/institutions", superAdmin.cookie, newInstitution);
    const res = await call("POST", "/api/institutions", superAdmin.cookie, { ...newInstitution, code: "GHS-HYD-01" });
    assert.equal(res.status, 409);
    assert.equal(res.body.message, "An institution with this code already exists");
    assert.equal(await Institution.countDocuments(), 1);
  });

  it("rejects an admin email that is already registered, creating nothing (409)", async () => {
    await createTestUser(ROLES.STUDENT, { email: newAdmin.email });
    const res = await call("POST", "/api/institutions", superAdmin.cookie, { ...newInstitution, admin: newAdmin });
    assert.equal(res.status, 409);
    assert.equal(res.body.message, "An account with this email already exists");
    assert.equal(await Institution.countDocuments(), 0);
  });

  it("rejects an invalid institution type (400)", async () => {
    const res = await call("POST", "/api/institutions", superAdmin.cookie, { ...newInstitution, institutionType: "university" });
    assert.equal(res.status, 400);
    assert.equal(res.body.details[0].field, "institutionType");
  });

  for (const extra of [{ isActive: false }, { createdBy: "665f1c2b9a1d4e0012345678" }, { admin: { ...newAdmin, role: "super_admin" } }]) {
    it(`rejects ${JSON.stringify(Object.keys(extra))} in the request (400)`, async () => {
      const res = await call("POST", "/api/institutions", superAdmin.cookie, { ...newInstitution, ...extra });
      assert.equal(res.status, 400);
      assert.equal(await Institution.countDocuments(), 0);
      assert.equal(await User.countDocuments({ role: ROLES.INSTITUTION_ADMIN }), 0);
    });
  }

  it("is refused to everyone except super admins", async () => {
    const institution = await createTestInstitution();
    assert.equal((await call("POST", "/api/institutions", undefined, newInstitution)).status, 401);
    for (const role of [ROLES.INSTITUTION_ADMIN, ROLES.TEACHER, ROLES.STUDENT]) {
      const { cookie } = await createTestUser(role, { institution: institution._id });
      assert.equal((await call("POST", "/api/institutions", cookie, newInstitution)).status, 403, role);
    }
  });
});

describe("GET /api/institutions", () => {
  it("paginates", async () => {
    for (let i = 1; i <= 25; i += 1) {
      await createTestInstitution({ name: `School ${String(i).padStart(2, "0")}`, code: `SCH-${i}` });
    }
    const first = await call("GET", "/api/institutions?page=1&limit=10", superAdmin.cookie);
    assert.equal(first.status, 200);
    assert.equal(first.body.institutions.length, 10);
    assert.deepEqual(first.body.pagination, { page: 1, limit: 10, total: 25, totalPages: 3 });
    assert.equal(first.body.institutions[0].name, "School 01", "sorted by name");

    const last = await call("GET", "/api/institutions?page=3&limit=10", superAdmin.cookie);
    assert.equal(last.body.institutions.length, 5);
  });

  it("searches name or code (case-insensitive) and filters by type and status", async () => {
    await createTestInstitution({ name: "Sunrise Public School", code: "SPS-1" });
    await createTestInstitution({ name: "City College", code: "CC-1", institutionType: "college" });
    await createTestInstitution({ name: "Old Closed College", code: "OCC-1", institutionType: "college", isActive: false });

    const names = async (query) =>
      (await call("GET", `/api/institutions?${query}`, superAdmin.cookie)).body.institutions.map((i) => i.name);

    assert.deepEqual(await names("search=sunrise"), ["Sunrise Public School"]);
    assert.deepEqual(await names("search=cc-1"), ["City College", "Old Closed College"]);
    assert.deepEqual(await names("search=.*"), [], "special characters are literal");
    assert.deepEqual(await names("type=college&status=active"), ["City College"]);
    assert.deepEqual(await names("status=inactive"), ["Old Closed College"]);
  });

  it("rejects invalid query parameters (400)", async () => {
    for (const query of ["limit=500", "page=0", "status=deleted", "type=university", "sortBy=name"]) {
      assert.equal((await call("GET", `/api/institutions?${query}`, superAdmin.cookie)).status, 400, query);
    }
  });

  it("is super-admin only (403 for institution admins)", async () => {
    const institution = await createTestInstitution();
    const admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: institution._id });
    assert.equal((await call("GET", "/api/institutions", admin.cookie)).status, 403);
  });
});

describe("GET /api/institutions/:id", () => {
  it("returns details to a super admin and to that institution's admin", async () => {
    const institution = await createTestInstitution();
    const admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: institution._id });
    for (const { cookie } of [superAdmin, admin]) {
      const res = await call("GET", `/api/institutions/${institution._id}`, cookie);
      assert.equal(res.status, 200);
      assert.equal(res.body.institution.id, String(institution._id));
    }
  });

  it("rejects an invalid ID (400) and answers 404 for an unknown one", async () => {
    assert.equal((await call("GET", "/api/institutions/not-an-id", superAdmin.cookie)).status, 400);
    assert.equal((await call("GET", "/api/institutions/665f1c2b9a1d4e0012345678", superAdmin.cookie)).status, 404);
  });
});

describe("PATCH /api/institutions/:id", () => {
  it("lets a super admin change identity and contact details", async () => {
    const institution = await createTestInstitution({ email: "old@school.in" });
    const res = await call("PATCH", `/api/institutions/${institution._id}`, superAdmin.cookie, {
      name: "Renamed School",
      code: "new-code",
      institutionType: "college",
      email: "",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.institution.name, "Renamed School");
    assert.equal(res.body.institution.code, "NEW-CODE");
    assert.equal(res.body.institution.institutionType, "college");
    assert.equal(res.body.institution.email, null, "empty string clears the field");
  });

  it("merges address fields instead of replacing the whole address", async () => {
    const institution = await createTestInstitution({ address: { street: "1 Main Rd", city: "Pune" } });
    const res = await call("PATCH", `/api/institutions/${institution._id}`, superAdmin.cookie, { address: { city: "Mumbai" } });
    assert.equal(res.body.institution.address.street, "1 Main Rd");
    assert.equal(res.body.institution.address.city, "Mumbai");
  });

  it("rejects a code already used by another institution (409)", async () => {
    await createTestInstitution({ code: "TAKEN-1" });
    const other = await createTestInstitution();
    const res = await call("PATCH", `/api/institutions/${other._id}`, superAdmin.cookie, { code: "taken-1" });
    assert.equal(res.status, 409);
  });

  it("lets an institution admin change contact details only", async () => {
    const institution = await createTestInstitution({ code: "KEEP-1" });
    const admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: institution._id });
    const path = `/api/institutions/${institution._id}`;

    const ok = await call("PATCH", path, admin.cookie, { phone: "+91 98765 43210", address: { city: "Chennai" } });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.institution.phone, "+91 98765 43210");

    for (const body of [{ code: "HACK-1" }, { isActive: false }, { name: "Hacked" }, { institutionType: "college" }, { createdBy: String(admin.user._id) }]) {
      const res = await call("PATCH", path, admin.cookie, body);
      assert.equal(res.status, 403, JSON.stringify(body));
    }
    const stored = await Institution.findById(institution._id);
    assert.equal(stored.code, "KEEP-1");
    assert.equal(stored.isActive, true);
  });

  it("rejects an empty update (400)", async () => {
    const institution = await createTestInstitution();
    assert.equal((await call("PATCH", `/api/institutions/${institution._id}`, superAdmin.cookie, {})).status, 400);
  });
});

describe("PATCH /api/institutions/:id/status", () => {
  it("lets a super admin deactivate and reactivate an institution", async () => {
    const institution = await createTestInstitution();
    const path = `/api/institutions/${institution._id}/status`;

    const off = await call("PATCH", path, superAdmin.cookie, { isActive: false });
    assert.equal(off.status, 200);
    assert.equal(off.body.institution.isActive, false);

    const on = await call("PATCH", path, superAdmin.cookie, { isActive: true });
    assert.equal(on.body.institution.isActive, true);
  });

  it("is refused to institution admins (403) and needs a boolean (400)", async () => {
    const institution = await createTestInstitution();
    const admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: institution._id });
    const path = `/api/institutions/${institution._id}/status`;
    assert.equal((await call("PATCH", path, admin.cookie, { isActive: false })).status, 403);
    assert.equal((await call("PATCH", path, superAdmin.cookie, { isActive: "no" })).status, 400);
    assert.equal((await Institution.findById(institution._id)).isActive, true);
  });
});

describe("statistics", () => {
  it("gives super admins platform totals", async () => {
    const a = await createTestInstitution();
    await createTestInstitution({ isActive: false });
    await createTestUser(ROLES.TEACHER, { institution: a._id });
    await createTestUser(ROLES.STUDENT, { institution: a._id, isActive: false });

    const res = await call("GET", "/api/institutions/stats", superAdmin.cookie);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.stats.institutions, { total: 2, active: 1, inactive: 1 });
    assert.equal(res.body.stats.users.total, 3); // incl. the super admin
    assert.equal(res.body.stats.users.inactive, 1);
    assert.equal(res.body.stats.users.byRole.teacher, 1);
  });

  it("gives an institution admin their own institution's numbers only", async () => {
    const a = await createTestInstitution();
    const b = await createTestInstitution();
    const admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: a._id });
    await createTestUser(ROLES.TEACHER, { institution: a._id });
    await createTestUser(ROLES.STUDENT, { institution: a._id });
    await createTestUser(ROLES.STUDENT, { institution: a._id, isActive: false });
    await createTestUser(ROLES.STUDENT, { institution: b._id });

    const res = await call("GET", `/api/institutions/${a._id}/stats`, admin.cookie);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.stats.students, { total: 2, active: 1, inactive: 1 });
    assert.deepEqual(res.body.stats.teachers, { total: 1, active: 1, inactive: 0 });
    assert.equal((await call("GET", "/api/institutions/stats", admin.cookie)).status, 403);
    assert.equal((await call("GET", `/api/institutions/${b._id}/stats`, admin.cookie)).status, 404);
  });
});
