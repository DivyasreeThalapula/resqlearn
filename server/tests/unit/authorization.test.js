import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import authorize from "../../src/middleware/authorize.js";
import authenticate from "../../src/middleware/authenticate.js";
import requireInstitution from "../../src/middleware/requireInstitution.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import {
  assertInstitutionAccess,
  canAccessInstitution,
  institutionFilter,
  scopeToInstitution,
} from "../../src/utils/institutionScope.js";

const INSTITUTION_A = "65a000000000000000000001";
const INSTITUTION_B = "65b000000000000000000002";

/** Runs a middleware and returns what it passed to next(). */
const run = async (middleware, req, res = { clearCookie: () => {} }) => {
  let nextArg = "next-not-called";
  await middleware(req, res, (arg) => {
    nextArg = arg;
  });
  return nextArg;
};

describe("authorize()", () => {
  const onlyAdmins = authorize(ROLES.INSTITUTION_ADMIN, ROLES.SUPER_ADMIN);

  it("returns 401 when nobody is logged in", async () => {
    assert.equal((await run(onlyAdmins, {})).statusCode, 401);
  });

  it("returns 403 for a role that is not allowed", async () => {
    assert.equal((await run(onlyAdmins, { user: { role: ROLES.STUDENT } })).statusCode, 403);
    assert.equal((await run(onlyAdmins, { user: { role: ROLES.TEACHER } })).statusCode, 403);
  });

  it("lets allowed roles through", async () => {
    assert.equal(await run(onlyAdmins, { user: { role: ROLES.INSTITUTION_ADMIN } }), undefined);
    assert.equal(await run(onlyAdmins, { user: { role: ROLES.SUPER_ADMIN } }), undefined);
  });

  it("refuses to be configured with unknown or no roles", () => {
    assert.throws(() => authorize("admin"));
    assert.throws(() => authorize());
  });
});

describe("authenticate() without a usable token (no database needed)", () => {
  it("returns 401 when there is no cookie", async () => {
    const error = await run(authenticate, { cookies: {} });
    assert.equal(error.statusCode, 401);
  });

  it("returns 401 and clears the cookie for a malformed token", async () => {
    let cleared = false;
    const error = await run(authenticate, { cookies: { resq_token: "not-a-jwt" } }, { clearCookie: () => (cleared = true) });
    assert.equal(error.statusCode, 401);
    assert.equal(cleared, true);
  });
});

describe("institution isolation helpers", () => {
  const teacherA = { role: ROLES.TEACHER, institution: INSTITUTION_A };
  const superAdmin = { role: ROLES.SUPER_ADMIN, institution: null };
  const unlinkedStudent = { role: ROLES.STUDENT, institution: null };

  it("limits queries to the user's own institution", () => {
    assert.deepEqual(institutionFilter(teacherA), { institution: INSTITUTION_A });
  });

  it("lets super admins query across institutions", () => {
    assert.deepEqual(institutionFilter(superAdmin), {});
  });

  it("rejects users who are not linked to an institution (403)", () => {
    assert.throws(() => institutionFilter(unlinkedStudent), { statusCode: 403 });
  });

  it("ignores an institution ID supplied in the request filter", () => {
    const filter = scopeToInstitution(teacherA, { _id: "x", institution: INSTITUTION_B });
    assert.deepEqual(filter, { _id: "x", institution: INSTITUTION_A });
  });

  it("checks ownership of an already-loaded record", () => {
    assert.equal(canAccessInstitution(teacherA, INSTITUTION_A), true);
    assert.equal(canAccessInstitution(teacherA, INSTITUTION_B), false);
    assert.equal(canAccessInstitution(superAdmin, INSTITUTION_B), true);
    assert.equal(canAccessInstitution(unlinkedStudent, INSTITUTION_A), false);
  });

  it("answers 404 (not 403) for another institution's record, so it isn't revealed", () => {
    assert.throws(() => assertInstitutionAccess(teacherA, INSTITUTION_B), { statusCode: 404 });
  });

  it("requireInstitution blocks unlinked users and lets super admins through (no database needed)", async () => {
    await assert.rejects(async () => run(requireInstitution, { user: unlinkedStudent }), { statusCode: 403 });
    assert.equal(await run(requireInstitution, { user: superAdmin }), undefined);
    // Linked users are checked against the database (institution must exist
    // and be active): see tests/integration/authorization.test.js.
  });
});
