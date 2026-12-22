import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import createApp from "../../src/app.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { resetSuperAdminPassword } from "../../src/modules/auth/account.service.js";
import { verifyPassword } from "../../src/utils/password.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import {
  createTestInstitution,
  createTestUser,
  REGISTRATION_CONSENT,
  signInWithPassword,
  TEST_PASSWORD,
} from "../helpers/fixtures.js";
import { authCookieHeader, findAuthCookie, startTestServer } from "../helpers/http.js";
import { TEST_JWT_SECRET } from "../helpers/testEnv.js";

const NEW_PASSWORD = "brandNew456";

let api;
const call = (method, path, cookie, body) => api.request(method, path, { cookie, body });
const login = (email, password) => api.request("POST", "/api/auth/login", { body: { email, password } });
const cookieFrom = (res) => authCookieHeader(findAuthCookie(res.setCookies).value);
const me = (cookie) => call("GET", "/api/auth/me", cookie);
const changePassword = (cookie, body) => call("PATCH", "/api/auth/password", cookie, body);

/**
 * Logs in through the API, as a browser would, and returns the session cookie.
 * Takes a user, or a fixture ({ user, totpSecret }) for an account with
 * two-step sign-in (every super admin), which also answers the code step.
 */
const loginAs = async (account, password = TEST_PASSWORD) => {
  const user = account.user ?? account;
  const res = await signInWithPassword(api, { user, email: user.email, password, totpSecret: account.totpSecret });
  assert.equal(res.status, 200, `login as ${user.email}`);
  return cookieFrom(res);
};

before(async () => {
  await startTestDb();
  api = await startTestServer(
    createApp({ rateLimits: { api: 100_000, login: 1_000, register: 1_000, passwordChange: 3 } })
  );
});
after(async () => {
  await api?.close();
  await stopTestDb();
});
beforeEach(() => clearTestDb());

describe("changing your own password", () => {
  it("replaces the password, keeps this session and ends every other session", async () => {
    const { user } = await createTestUser(ROLES.STUDENT);
    const laptop = await loginAs(user);
    const phone = await loginAs(user);

    const res = await changePassword(laptop, { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(res.text.includes(NEW_PASSWORD), false, "the password is never echoed");
    const renewed = cookieFrom(res);

    assert.equal((await me(renewed)).status, 200, "this browser stays signed in");
    assert.equal((await me(laptop)).status, 401, "the cookie from before the change no longer works");
    assert.equal((await me(phone)).status, 401, "other devices are signed out");

    assert.equal((await login(user.email, TEST_PASSWORD)).status, 401, "the old password stops working");
    assert.equal((await login(user.email, NEW_PASSWORD)).status, 200, "the new password works");

    const stored = await User.findById(user._id).select("+password");
    assert.match(stored.password, /^\$2[aby]\$12\$/, "stored as a bcrypt hash");
    assert.equal(stored.tokenVersion, 1);
  });

  it("rejects a wrong current password (400) and changes nothing", async () => {
    const { user } = await createTestUser(ROLES.TEACHER);
    const cookie = await loginAs(user);
    const res = await changePassword(cookie, { currentPassword: "wrongPass999", newPassword: NEW_PASSWORD });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, "Current password is incorrect");
    assert.deepEqual(res.body.details.map((d) => d.field), ["currentPassword"]);

    assert.equal((await me(cookie)).status, 200, "the session is untouched");
    const stored = await User.findById(user._id).select("+password");
    assert.equal(await verifyPassword(TEST_PASSWORD, stored.password), true);
    assert.equal(stored.tokenVersion, 0);
  });

  it("validates the new password (400)", async () => {
    const { cookie } = await createTestUser(ROLES.STUDENT);
    for (const newPassword of ["short1", "noNumbersHere", TEST_PASSWORD]) {
      const res = await changePassword(cookie, { currentPassword: TEST_PASSWORD, newPassword });
      assert.equal(res.status, 400, newPassword);
      assert.equal(res.body.details[0].field, "newPassword");
    }
  });

  it("requires a session (401)", async () => {
    const res = await changePassword(undefined, { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD });
    assert.equal(res.status, 401);
  });

  it("limits wrong current passwords per user (429), without affecting other users", async () => {
    const { cookie } = await createTestUser(ROLES.STUDENT);
    const wrong = { currentPassword: "wrongPass999", newPassword: NEW_PASSWORD };
    for (let i = 0; i < 3; i += 1) assert.equal((await changePassword(cookie, wrong)).status, 400);
    assert.equal((await changePassword(cookie, wrong)).status, 429);
    assert.equal(
      (await changePassword(cookie, { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD })).status,
      429,
      "even the right password waits out the limit"
    );

    const { cookie: other } = await createTestUser(ROLES.STUDENT);
    assert.equal((await changePassword(other, wrong)).status, 400, "another user has their own limit");
  });
});

describe("signing out of all other devices", () => {
  it("ends every other session and renews this one", async () => {
    const { user } = await createTestUser(ROLES.INSTITUTION_ADMIN, {
      institution: (await createTestInstitution())._id,
    });
    const here = await loginAs(user);
    const elsewhere = await loginAs(user);

    const res = await call("POST", "/api/auth/sessions/revoke", here);
    assert.equal(res.status, 200);
    const renewed = cookieFrom(res);

    assert.equal((await me(renewed)).status, 200);
    assert.equal((await me(elsewhere)).status, 401);
    assert.equal((await me(here)).status, 401, "the old cookie value is also retired");
    assert.equal((await login(user.email, TEST_PASSWORD)).status, 200, "the password is unchanged");
  });

  it("requires a session (401)", async () => {
    assert.equal((await call("POST", "/api/auth/sessions/revoke")).status, 401);
  });
});

describe("session versions", () => {
  it("still accept tokens issued before versions existed (no ver claim) at version 0", async () => {
    const { user } = await createTestUser(ROLES.STUDENT);
    const legacy = jwt.sign({}, TEST_JWT_SECRET, {
      subject: String(user._id), issuer: "resqlearn-api", audience: "resqlearn-web", expiresIn: 60,
    });
    assert.equal((await me(authCookieHeader(legacy))).status, 200);

    await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
    assert.equal((await me(authCookieHeader(legacy))).status, 401);
  });

  it("reject a token with a version from the future or of the wrong type", async () => {
    const { user } = await createTestUser(ROLES.STUDENT);
    for (const ver of [5, "0", null]) {
      const token = jwt.sign({ ver }, TEST_JWT_SECRET, {
        subject: String(user._id), issuer: "resqlearn-api", audience: "resqlearn-web", expiresIn: 60,
      });
      assert.equal((await me(authCookieHeader(token))).status, 401, JSON.stringify(ver));
    }
  });
});

describe("admin password reset", () => {
  let schoolA;
  let schoolB;
  let superAdmin;
  let adminA;
  let adminB;
  const base = (school) => `/api/institutions/${school._id}`;
  const reset = (cookie, school, path, member) =>
    call("POST", `${base(school)}/${path}/${member._id}/reset-password`, cookie);

  beforeEach(async () => {
    schoolA = await createTestInstitution({ name: "School A" });
    schoolB = await createTestInstitution({ name: "School B" });
    superAdmin = await createTestUser(ROLES.SUPER_ADMIN);
    adminA = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: schoolA._id });
    adminB = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: schoolB._id });
  });

  for (const [path, role] of [["teachers", ROLES.TEACHER], ["students", ROLES.STUDENT]]) {
    it(`an institution admin resets one of their ${path}: temporary password shown once, sessions ended`, async () => {
      const member = (await createTestUser(role, { institution: schoolA._id })).user;
      const memberSession = await loginAs(member);

      const res = await reset(adminA.cookie, schoolA, path, member);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("cache-control"), "no-store");
      const { temporaryPassword } = res.body;
      assert.match(temporaryPassword, /^[A-Za-z2-9]{12}$/);
      assert.equal(res.body.user.mustChangePassword, true);
      assert.equal(/\$2[aby]\$/.test(res.text), false, "no hash in the response");

      const stored = await User.findById(member._id).select("+password");
      assert.notEqual(stored.password, temporaryPassword, "never stored in plain text");
      assert.equal(await verifyPassword(temporaryPassword, stored.password), true);

      assert.equal((await me(memberSession)).status, 401, "the member's existing sessions end");
      assert.equal((await login(member.email, TEST_PASSWORD)).status, 401, "the old password stops working");
    });
  }

  it("a super admin resets admins, teachers and students in any institution", async () => {
    const teacherB = (await createTestUser(ROLES.TEACHER, { institution: schoolB._id })).user;
    assert.equal((await reset(superAdmin.cookie, schoolA, "admins", adminA.user)).status, 200);
    assert.equal((await reset(superAdmin.cookie, schoolB, "teachers", teacherB)).status, 200);
  });

  it("an institution admin can't reset another institution's members, via either URL (404)", async () => {
    const studentB = (await createTestUser(ROLES.STUDENT, { institution: schoolB._id })).user;
    assert.equal((await reset(adminA.cookie, schoolB, "students", studentB)).status, 404);
    assert.equal((await reset(adminA.cookie, schoolA, "students", studentB)).status, 404);
    const stored = await User.findById(studentB._id);
    assert.equal(stored.mustChangePassword, false);
    assert.equal(stored.tokenVersion, 0);
  });

  it("an institution admin can't reset admins, even in their own institution (403)", async () => {
    const otherAdminA = (await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: schoolA._id })).user;
    assert.equal((await reset(adminA.cookie, schoolA, "admins", otherAdminA)).status, 403);
  });

  it("a member of the wrong kind for the URL isn't found (404)", async () => {
    const teacherA = (await createTestUser(ROLES.TEACHER, { institution: schoolA._id })).user;
    assert.equal((await reset(adminA.cookie, schoolA, "students", teacherA)).status, 404);
  });

  it("teachers and students can't reset anyone (403)", async () => {
    const studentA = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
    const teacherA = await createTestUser(ROLES.TEACHER, { institution: schoolA._id });
    assert.equal((await reset(teacherA.cookie, schoolA, "students", studentA.user)).status, 403);
    assert.equal((await reset(studentA.cookie, schoolA, "students", studentA.user)).status, 403);
  });

  it("rejects an invalid member ID (400)", async () => {
    const res = await call("POST", `${base(schoolA)}/students/not-an-id/reset-password`, adminA.cookie);
    assert.equal(res.status, 400);
  });
});

describe("choosing your own password at first login", () => {
  it("new members are flagged; until they change it only who-am-I, log out and change password work", async () => {
    const school = await createTestInstitution();
    const admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: school._id });
    const created = await call("POST", `/api/institutions/${school._id}/students`, admin.cookie, {
      name: "Ravi Kumar", email: "ravi@school.edu", password: "givenPass123",
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.user.mustChangePassword, true);

    const loggedIn = await login("ravi@school.edu", "givenPass123");
    assert.equal(loggedIn.status, 200, "they can still log in");
    assert.equal(loggedIn.body.user.mustChangePassword, true);
    const cookie = cookieFrom(loggedIn);

    assert.equal((await me(cookie)).status, 200);
    for (const path of ["/api/modules", "/api/quizzes", "/api/progress", "/api/quiz-attempts"]) {
      const res = await call("GET", path, cookie);
      assert.equal(res.status, 403, path);
      assert.equal(res.body.code, "PASSWORD_CHANGE_REQUIRED", path);
    }
    assert.equal((await call("POST", "/api/auth/sessions/revoke", cookie)).status, 403);

    const changed = await changePassword(cookie, { currentPassword: "givenPass123", newPassword: NEW_PASSWORD });
    assert.equal(changed.status, 200);
    assert.equal(changed.body.user.mustChangePassword, false);
    const renewed = cookieFrom(changed);
    assert.equal((await call("GET", "/api/modules", renewed)).status, 200, "everything opens up afterwards");
  });

  it("a reset member logs in with the temporary password and must change it", async () => {
    const school = await createTestInstitution();
    const admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: school._id });
    const { user: teacher } = await createTestUser(ROLES.TEACHER, { institution: school._id });
    const { body } = await call("POST", `/api/institutions/${school._id}/teachers/${teacher._id}/reset-password`, admin.cookie);

    const res = await login(teacher.email, body.temporaryPassword);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.mustChangePassword, true);
    assert.equal((await call("GET", "/api/modules", cookieFrom(res))).status, 403);
  });

  it("public sign-ups choose their own password, so they aren't flagged", async () => {
    const res = await api.request("POST", "/api/auth/register", {
      body: { name: "Asha Rao", email: "asha@example.com", password: "safePass123", ...REGISTRATION_CONSENT },
    });
    assert.equal(res.body.user.mustChangePassword, false);
    const cookie = await loginAs({ email: "asha@example.com" }, "safePass123");
    assert.equal((await call("GET", "/api/modules", cookie)).status, 200);
  });
});

describe("who am I", () => {
  it("includes the institution's name for members, and null for public learners", async () => {
    const school = await createTestInstitution({ name: "Govt High School" });
    const teacher = await createTestUser(ROLES.TEACHER, { institution: school._id });
    assert.equal((await me(teacher.cookie)).body.user.institutionName, "Govt High School");

    const learner = await createTestUser(ROLES.STUDENT);
    assert.equal((await me(learner.cookie)).body.user.institutionName, null);
  });
});

describe("super admin password reset (command-line script)", () => {
  it("resets only super admin accounts and ends their sessions", async () => {
    const superAdmin = await createTestUser(ROLES.SUPER_ADMIN);
    const { user } = superAdmin;
    const session = await loginAs(superAdmin);

    await resetSuperAdminPassword({ email: user.email, newPassword: NEW_PASSWORD });
    assert.equal((await me(session)).status, 401);
    assert.equal((await login(user.email, TEST_PASSWORD)).status, 401, "the old password stops working");
    // The new password works, and two-step sign-in still applies afterwards.
    const res = await signInWithPassword(api, { user, password: NEW_PASSWORD, totpSecret: superAdmin.totpSecret });
    assert.equal(res.status, 200, res.text);
    assert.equal(res.body.user.mustChangePassword, false, "they typed the password themselves");

    const { user: admin } = await createTestUser(ROLES.INSTITUTION_ADMIN, {
      institution: (await createTestInstitution())._id,
    });
    await assert.rejects(resetSuperAdminPassword({ email: admin.email, newPassword: NEW_PASSWORD }), /No super admin/);
    assert.equal((await login(admin.email, TEST_PASSWORD)).status, 200, "other accounts are untouched");
  });
});
