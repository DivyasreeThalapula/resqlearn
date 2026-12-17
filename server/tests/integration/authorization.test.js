import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import authenticate from "../../src/middleware/authenticate.js";
import authorize from "../../src/middleware/authorize.js";
import requireInstitution from "../../src/middleware/requireInstitution.js";
import errorHandler from "../../src/middleware/errorHandler.js";
import Institution from "../../src/modules/institutions/institution.model.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { signAccessToken } from "../../src/modules/auth/auth.tokens.js";
import ApiError from "../../src/utils/ApiError.js";
import { hashPassword } from "../../src/utils/password.js";
import { scopeToInstitution } from "../../src/utils/institutionScope.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { authCookieHeader, startTestServer } from "../helpers/http.js";

// A stand-in for future institution-owned data (lessons, drills, ...).
const Resource = mongoose.model(
  "TestResource",
  new mongoose.Schema({ title: String, institution: mongoose.Schema.Types.ObjectId })
);

const INSTITUTION_A = new mongoose.Types.ObjectId();
const INSTITUTION_B = new mongoose.Types.ObjectId();

/** A tiny app that uses the real middleware the way future feature routes will. */
const buildTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());

  app.get("/admin-area", authenticate, authorize(ROLES.INSTITUTION_ADMIN, ROLES.SUPER_ADMIN), (req, res) =>
    res.json({ success: true })
  );

  app.get("/resources", authenticate, requireInstitution, async (req, res) => {
    // Even if the browser asks for another institution, the scope overrides it.
    const requested = req.query.institution ? { institution: req.query.institution } : {};
    const items = await Resource.find(scopeToInstitution(req.user, requested)).lean();
    res.json({ success: true, titles: items.map((i) => i.title).sort() });
  });

  app.get("/resources/:id", authenticate, requireInstitution, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound();
    const item = await Resource.findOne(scopeToInstitution(req.user, { _id: req.params.id })).lean();
    if (!item) throw ApiError.notFound();
    res.json({ success: true, title: item.title });
  });

  app.use(errorHandler);
  return app;
};

let api;
let passwordHash;
const createUser = async (role, institution = null) => {
  const user = await User.create({
    name: `${role} user`,
    email: `${role}.${new mongoose.Types.ObjectId()}@example.com`,
    password: passwordHash,
    role,
    institution,
  });
  return { user, cookie: authCookieHeader(signAccessToken(user._id)) };
};
const get = (path, cookie) => api.request("GET", path, { cookie });

before(async () => {
  await startTestDb();
  passwordHash = await hashPassword("safePass123");
  api = await startTestServer(buildTestApp());
});
after(async () => {
  await api?.close();
  await stopTestDb();
});
beforeEach(async () => {
  await clearTestDb();
  // Since Phase 2, institution-only routes check that the institution exists and is active.
  const createdBy = new mongoose.Types.ObjectId();
  await Institution.create([
    { _id: INSTITUTION_A, name: "School A", code: "SCH-A", institutionType: "school", createdBy },
    { _id: INSTITUTION_B, name: "School B", code: "SCH-B", institutionType: "school", createdBy },
  ]);
});

describe("role-based authorization", () => {
  it("returns 401 to anonymous visitors", async () => {
    assert.equal((await get("/admin-area")).status, 401);
  });

  it("returns 403 to roles that are not allowed", async () => {
    for (const role of [ROLES.STUDENT, ROLES.TEACHER]) {
      const { cookie } = await createUser(role, INSTITUTION_A);
      assert.equal((await get("/admin-area", cookie)).status, 403, role);
    }
  });

  it("allows the permitted roles", async () => {
    const admin = await createUser(ROLES.INSTITUTION_ADMIN, INSTITUTION_A);
    const superAdmin = await createUser(ROLES.SUPER_ADMIN);
    assert.equal((await get("/admin-area", admin.cookie)).status, 200);
    assert.equal((await get("/admin-area", superAdmin.cookie)).status, 200);
  });

  it("applies role changes immediately, even for an existing session", async () => {
    const { user, cookie } = await createUser(ROLES.INSTITUTION_ADMIN, INSTITUTION_A);
    assert.equal((await get("/admin-area", cookie)).status, 200);
    await User.updateOne({ _id: user._id }, { role: ROLES.STUDENT });
    assert.equal((await get("/admin-area", cookie)).status, 403);
  });
});

describe("institution data isolation", () => {
  let resourceA;
  let resourceB;
  beforeEach(async () => {
    resourceA = await Resource.create({ title: "A drill plan", institution: INSTITUTION_A });
    resourceB = await Resource.create({ title: "B drill plan", institution: INSTITUTION_B });
  });

  it("lets a user read their own institution's data", async () => {
    const { cookie } = await createUser(ROLES.TEACHER, INSTITUTION_A);
    const res = await get(`/resources/${resourceA._id}`, cookie);
    assert.equal(res.status, 200);
    assert.equal(res.body.title, "A drill plan");
  });

  it("returns 404 when a user changes the ID to another institution's record", async () => {
    const { cookie } = await createUser(ROLES.TEACHER, INSTITUTION_A);
    const res = await get(`/resources/${resourceB._id}`, cookie);
    assert.equal(res.status, 404);
    assert.equal(res.text.includes("B drill plan"), false);
  });

  it("ignores an institution ID supplied in the query string", async () => {
    const { cookie } = await createUser(ROLES.INSTITUTION_ADMIN, INSTITUTION_A);
    const res = await get(`/resources?institution=${INSTITUTION_B}`, cookie);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.titles, ["A drill plan"]);
  });

  it("lets super admins see every institution", async () => {
    const { cookie } = await createUser(ROLES.SUPER_ADMIN);
    assert.deepEqual((await get("/resources", cookie)).body.titles, ["A drill plan", "B drill plan"]);
    assert.equal((await get(`/resources/${resourceB._id}`, cookie)).status, 200);
  });

  it("blocks every user of a deactivated institution (403), but not super admins", async () => {
    const { cookie } = await createUser(ROLES.TEACHER, INSTITUTION_A);
    await Institution.updateOne({ _id: INSTITUTION_A }, { isActive: false });
    const res = await get(`/resources/${resourceA._id}`, cookie);
    assert.equal(res.status, 403);
    assert.match(res.body.message, /deactivated/);
    const superAdmin = await createUser(ROLES.SUPER_ADMIN);
    assert.equal((await get(`/resources/${resourceA._id}`, superAdmin.cookie)).status, 200);
  });

  it("blocks users whose institution no longer exists (403)", async () => {
    const { cookie } = await createUser(ROLES.TEACHER, new mongoose.Types.ObjectId());
    assert.equal((await get("/resources", cookie)).status, 403);
  });

  it("blocks users who are not linked to any institution (403)", async () => {
    const { cookie } = await createUser(ROLES.STUDENT, null);
    assert.equal((await get("/resources", cookie)).status, 403);
  });
});
