import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import ConsentRecord from "../../src/modules/privacy/consentRecord.model.js";
import {
  AGE_GROUPS,
  ANONYMISED_NAME,
  GUARDIAN_CONSENT_STATUSES,
  PRIVACY_NOTICE_VERSION,
} from "../../src/modules/privacy/privacy.constants.js";
import { anonymiseUser, findRetentionCandidates } from "../../src/modules/privacy/privacy.service.js";
import LearningProgress from "../../src/modules/progress/progress.model.js";
import QuizAttempt from "../../src/modules/quizzes/quizAttempt.model.js";
import SimulationRun from "../../src/modules/simulations/simulationRun.model.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestInstitution, createTestUser, REGISTRATION_CONSENT, TEST_PASSWORD } from "../helpers/fixtures.js";
import { authCookieHeader, findAuthCookie, startTestServer } from "../helpers/http.js";

let api;
const call = (method, path, cookie, body) => api.request(method, path, { cookie, body });
const person = (email, extra = {}) => ({ name: "Asha Rao", email, password: "safePass123", ...REGISTRATION_CONSENT, ...extra });
const loginCookie = async (email, password) => {
  const res = await call("POST", "/api/auth/login", undefined, { email, password });
  return res.status === 200 ? authCookieHeader(findAuthCookie(res.setCookies).value) : null;
};

before(async () => {
  await startTestDb();
  api = await startTestServer(createApp({ rateLimits: { api: 100_000, login: 1_000, register: 1_000 } }));
});
after(async () => {
  await api?.close();
  await stopTestDb();
});
beforeEach(clearTestDb);

describe("privacy notice", () => {
  it("anyone can read the current version and the registration mode", async () => {
    const res = await call("GET", "/api/privacy/notice");
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.notice, { version: PRIVACY_NOTICE_VERSION, status: "draft" });
    assert.equal(res.body.publicRegistration, "adults_only");
  });

  it("sign-up records who accepted which version and when", async () => {
    const before = Date.now();
    const res = await call("POST", "/api/auth/register", undefined, person("asha@example.com"));
    assert.equal(res.status, 201, res.text);
    assert.equal(res.body.user.privacy.noticeVersion, PRIVACY_NOTICE_VERSION);
    assert.equal(res.body.user.privacy.ageGroup, AGE_GROUPS.ADULT);

    const records = await ConsentRecord.find().lean();
    assert.equal(records.length, 1);
    assert.equal(String(records[0].user), res.body.user.id);
    assert.equal(String(records[0].recordedBy), res.body.user.id);
    assert.equal(records[0].type, "privacy_notice");
    assert.equal(records[0].noticeVersion, PRIVACY_NOTICE_VERSION);
    assert.equal(records[0].method, "registration");
    assert.ok(records[0].createdAt.getTime() >= before);
  });

  it("sign-up with an out-of-date notice version is refused (409) and creates nothing", async () => {
    const res = await call("POST", "/api/auth/register", undefined, person("asha@example.com", { privacyNoticeVersion: "old" }));
    assert.equal(res.status, 409);
    assert.equal(res.body.code, "PRIVACY_NOTICE_CHANGED");
    assert.equal(await User.countDocuments(), 0);
    assert.equal(await ConsentRecord.countDocuments(), 0);
  });

  it("sign-up without accepting the notice or confirming age is refused (400)", async () => {
    for (const change of [{ acceptPrivacyNotice: false }, { confirmAdult: false }, { confirmAdult: undefined }]) {
      const res = await call("POST", "/api/auth/register", undefined, person("asha@example.com", change));
      assert.equal(res.status, 400, JSON.stringify(change));
    }
    assert.equal(await User.countDocuments(), 0);
  });

  it("public sign-up can be closed entirely (403)", async () => {
    const closed = await startTestServer(createApp({ publicRegistration: "closed", rateLimits: { api: 1_000, register: 1_000 } }));
    try {
      const res = await closed.request("POST", "/api/auth/register", { body: person("asha@example.com") });
      assert.equal(res.status, 403);
      assert.equal(res.body.code, "REGISTRATION_CLOSED");
      assert.equal(await User.countDocuments(), 0);
    } finally {
      await closed.close();
    }
  });

  it("accounts an admin created accept the notice after signing in, once", async () => {
    const school = await createTestInstitution();
    const { user, cookie } = await createTestUser(ROLES.TEACHER, { institution: school._id });
    assert.equal((await call("GET", "/api/auth/me", cookie)).body.user.privacy.noticeVersion, null);

    assert.equal((await call("POST", "/api/privacy/notice/accept", undefined, { version: PRIVACY_NOTICE_VERSION })).status, 401);
    const stale = await call("POST", "/api/privacy/notice/accept", cookie, { version: "old" });
    assert.equal(stale.status, 409);

    const ok = await call("POST", "/api/privacy/notice/accept", cookie, { version: PRIVACY_NOTICE_VERSION });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.user.privacy.noticeVersion, PRIVACY_NOTICE_VERSION);
    assert.equal((await call("POST", "/api/privacy/notice/accept", cookie, { version: PRIVACY_NOTICE_VERSION })).status, 200);

    const records = await ConsentRecord.find({ user: user._id }).lean();
    assert.equal(records.length, 1, "accepting again adds no duplicate record");
    assert.equal(records[0].method, "in_app");
    assert.equal(String(records[0].institution), String(school._id));
  });
});

describe("guardian consent for students", () => {
  let school, otherSchool, superAdmin, admin, otherAdmin, teacher, student;
  const consentPath = (s, member) => `/api/institutions/${s._id}/students/${member._id}/consent`;

  beforeEach(async () => {
    school = await createTestInstitution();
    otherSchool = await createTestInstitution();
    superAdmin = await createTestUser(ROLES.SUPER_ADMIN);
    admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: school._id });
    otherAdmin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: otherSchool._id });
    teacher = await createTestUser(ROLES.TEACHER, { institution: school._id });
    student = (await createTestUser(ROLES.STUDENT, { institution: school._id })).user;
  });

  it("students an institution adds start with an unknown age and no consent", async () => {
    const res = await call("GET", `/api/institutions/${school._id}/students`, admin.cookie);
    assert.deepEqual(
      { ageGroup: res.body.users[0].privacy.ageGroup, guardianConsent: res.body.users[0].privacy.guardianConsent },
      { ageGroup: AGE_GROUPS.UNKNOWN, guardianConsent: GUARDIAN_CONSENT_STATUSES.NOT_RECORDED }
    );
  });

  it("an admin records consent, then its withdrawal; each change is kept in the history", async () => {
    const given = await call("PUT", consentPath(school, student), admin.cookie, {
      ageGroup: AGE_GROUPS.UNDER_18, guardianConsent: true, reference: "Form 2026/114",
    });
    assert.equal(given.status, 200, given.text);
    assert.equal(given.body.user.privacy.guardianConsent, "given");

    // Saving the same thing again adds no record.
    await call("PUT", consentPath(school, student), admin.cookie, { ageGroup: AGE_GROUPS.UNDER_18, guardianConsent: true });

    const withdrawn = await call("PUT", consentPath(school, student), superAdmin.cookie, { ageGroup: AGE_GROUPS.UNDER_18, guardianConsent: false });
    assert.equal(withdrawn.body.user.privacy.guardianConsent, "withdrawn");

    const records = await ConsentRecord.find({ user: student._id, type: "guardian_consent" }).sort({ createdAt: 1 }).lean();
    assert.deepEqual(records.map((r) => [r.action, r.method, r.reference]), [
      ["given", "institution", "Form 2026/114"],
      ["withdrawn", "platform", null],
    ]);
    assert.equal(String(records[0].recordedBy), String(admin.user._id));
  });

  it("guardian consent is not recorded for an adult", async () => {
    const res = await call("PUT", consentPath(school, student), admin.cookie, { ageGroup: AGE_GROUPS.ADULT, guardianConsent: true });
    assert.equal(res.status, 400);
    const ok = await call("PUT", consentPath(school, student), admin.cookie, { ageGroup: AGE_GROUPS.ADULT });
    assert.equal(ok.body.user.privacy.ageGroup, AGE_GROUPS.ADULT);
  });

  it("only this institution's admins and super admins may record it", async () => {
    const body = { ageGroup: AGE_GROUPS.UNDER_18, guardianConsent: true };
    assert.equal((await call("PUT", consentPath(school, student), otherAdmin.cookie, body)).status, 404);
    assert.equal((await call("PUT", consentPath(school, student), teacher.cookie, body)).status, 403);
    assert.equal((await call("PUT", consentPath(school, teacher.user), admin.cookie, body)).status, 404, "students only");
    assert.equal(await ConsentRecord.countDocuments({ type: "guardian_consent" }), 0);
  });

  it("is off by default: students without consent can still use the app", async () => {
    const cookie = authCookieHeader((await import("../../src/modules/auth/auth.tokens.js")).signAccessToken(student._id));
    assert.equal((await call("GET", "/api/modules", cookie)).status, 200);
    assert.equal((await call("GET", "/api/auth/me", cookie)).body.user.privacy.waitingForGuardianConsent, false);
  });
});

describe("exporting one person's data", () => {
  let school, otherSchool, superAdmin, admin, otherAdmin, teacher, student;

  beforeEach(async () => {
    school = await createTestInstitution({ name: "Green Valley School" });
    otherSchool = await createTestInstitution();
    superAdmin = await createTestUser(ROLES.SUPER_ADMIN);
    admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: school._id });
    otherAdmin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: otherSchool._id });
    teacher = await createTestUser(ROLES.TEACHER, { institution: school._id });
    student = await createTestUser(ROLES.STUDENT, { institution: school._id, email: "ravi@example.com" });
  });

  it("a learner downloads their own data, without hashes, session counters or answer keys", async () => {
    await call("POST", "/api/privacy/notice/accept", student.cookie, { version: PRIVACY_NOTICE_VERSION });
    const res = await call("GET", "/api/privacy/my-data", student.cookie);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-disposition"), /attachment; filename="resqlearn-data-[0-9a-f]{24}\.json"/);
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(res.body.account.email, "ravi@example.com");
    assert.deepEqual(res.body.account.institution, { id: String(school._id), name: "Green Valley School" });
    assert.equal(res.body.consentRecords.length, 1);
    assert.equal(res.body.consentRecords[0].recordedBySelf, true);
    for (const secret of ["$2b$", "tokenVersion", "correctOption", "password\""]) {
      assert.equal(res.text.includes(secret), false, secret);
    }
  });

  it("includes learning progress and quiz attempts with the learner's own answers", async () => {
    const questionId = "665f1c2b9a1d4e0012345601";
    const optionA = "665f1c2b9a1d4e0012345611";
    const optionB = "665f1c2b9a1d4e0012345612";
    await LearningProgress.create({ user: student.user._id, module: "665f1c2b9a1d4e0012345699", institution: school._id, completionPercentage: 50 });
    await QuizAttempt.create({
      quiz: "665f1c2b9a1d4e0012345698", user: student.user._id, institution: school._id, attemptNumber: 1, status: "submitted",
      questions: [{ question: questionId, text: "Where do you shelter?", options: [{ _id: optionA, text: "Under a desk" }, { _id: optionB, text: "By a window" }], correctOption: optionA, explanation: "Desks protect you.", marks: 1, order: 1 }],
      answers: new Map([[questionId, optionB]]), passingScore: 50, totalMarks: 1, scoreObtained: 0, percentage: 0, passed: false,
      startedAt: new Date(), submittedAt: new Date(),
    });

    const res = await call("GET", `/api/institutions/${school._id}/students/${student.user._id}/export`, admin.cookie);
    assert.equal(res.status, 200, res.text);
    assert.equal(res.body.learningProgress[0].completionPercentage, 50);
    assert.deepEqual(res.body.quizAttempts[0].answers, [{ question: "Where do you shelter?", answer: "By a window" }]);
    assert.equal(res.text.includes("Under a desk"), true, "options are part of the question shown");
    assert.equal("correctOption" in res.body.quizAttempts[0], false);
  });

  it("follows institution isolation and role permissions", async () => {
    const path = `/api/institutions/${school._id}/students/${student.user._id}/export`;
    assert.equal((await call("GET", path, otherAdmin.cookie)).status, 404);
    assert.equal((await call("GET", path, teacher.cookie)).status, 403);
    assert.equal((await call("GET", path, student.cookie)).status, 403);
    assert.equal((await call("GET", path, superAdmin.cookie)).status, 200);
    // Institution admins can't export another admin; only super admins manage admins.
    const adminPath = `/api/institutions/${school._id}/admins/${admin.user._id}/export`;
    assert.equal((await call("GET", adminPath, admin.cookie)).status, 403);
    assert.equal((await call("GET", adminPath, superAdmin.cookie)).status, 200);
    // The super admin route covers anyone, including public learners.
    assert.equal((await call("GET", `/api/users/${student.user._id}/export`, superAdmin.cookie)).status, 200);
    assert.equal((await call("GET", `/api/users/${student.user._id}/export`, admin.cookie)).status, 403);
  });
});

// A run of a two-scene simulation, stored directly (the simulation API is tested elsewhere).
const CHOICE_SAFE = "665f1c2b9a1d4e0012345621";
const CHOICE_UNSAFE = "665f1c2b9a1d4e0012345622";
const simulationRun = (user, institution, { status, runNumber }) => ({
  simulation: "665f1c2b9a1d4e0012345697",
  user,
  institution,
  runNumber,
  status,
  startScene: "start",
  currentScene: status === "completed" ? "end" : "start",
  scenes: [
    {
      key: "start", type: "decision", title: "Smoke in the corridor", text: "The alarm rings.",
      choices: [
        { _id: CHOICE_SAFE, text: "Crawl to the stairs", nextScene: "end", feedback: "Staying low helps.", safetyRating: "safe", points: 10 },
        { _id: CHOICE_UNSAFE, text: "Take the lift", nextScene: "end", feedback: "Lifts can stop.", safetyRating: "unsafe", points: 0 },
      ],
    },
    { key: "end", type: "ending", title: "Outside", text: "You are outside.", outcome: "safe", debrief: "Well done." },
  ],
  steps: status === "completed" ? [{ scene: "start", choice: CHOICE_SAFE, points: 10, at: new Date() }] : [],
  revision: status === "completed" ? 1 : 0,
  pointsEarned: status === "completed" ? 10 : 0,
  maxPoints: 10,
  ...(status === "completed" && { outcome: "safe", completedAt: new Date() }),
  startedAt: new Date(),
});

describe("simulation runs in privacy requests", () => {
  let school, admin, student;

  beforeEach(async () => {
    school = await createTestInstitution();
    admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: school._id });
    student = await createTestUser(ROLES.STUDENT, { institution: school._id, email: "ravi@example.com" });
    await SimulationRun.create(simulationRun(student.user._id, school._id, { status: "completed", runNumber: 1 }));
    await SimulationRun.create(simulationRun(student.user._id, school._id, { status: "in_progress", runNumber: 2 }));
  });

  it("the export includes the learner's runs and choices, but not how choices were rated", async () => {
    const res = await call("GET", "/api/privacy/my-data", student.cookie);
    assert.equal(res.status, 200, res.text);
    const [finished, unfinished] = res.body.simulationRuns;
    assert.equal(res.body.simulationRuns.length, 2);
    assert.deepEqual(
      [finished.runNumber, finished.status, finished.outcome, finished.pointsEarned, finished.maxPoints],
      [1, "completed", "safe", 10, 10]
    );
    assert.deepEqual(finished.steps.map(({ scene, choice }) => ({ scene, choice })), [{ scene: "Smoke in the corridor", choice: "Crawl to the stairs" }]);
    assert.deepEqual([unfinished.status, unfinished.outcome, unfinished.pointsEarned, unfinished.steps], ["in_progress", null, null, []]);
    for (const hidden of ["safetyRating", "Take the lift", "nextScene"]) assert.equal(res.text.includes(hidden), false, hidden);

    const byAdmin = await call("GET", `/api/institutions/${school._id}/students/${student.user._id}/export`, admin.cookie);
    assert.equal(byAdmin.body.simulationRuns.length, 2);
  });

  it("anonymising deletes unfinished runs and keeps finished ones for statistics", async () => {
    const res = await call("POST", `/api/institutions/${school._id}/students/${student.user._id}/anonymise`, admin.cookie, {
      confirmEmail: "ravi@example.com",
    });
    assert.equal(res.status, 200, res.text);
    const left = await SimulationRun.find({ user: student.user._id }).lean();
    assert.deepEqual(left.map((r) => [r.runNumber, r.status]), [[1, "completed"]]);
  });
});

describe("deleting a person's personal data (anonymising)", () => {
  let school, otherSchool, superAdmin, admin, otherAdmin, teacher, student, studentEmail;
  const anonymisePath = (s, kind, member) => `/api/institutions/${s._id}/${kind}/${member._id}/anonymise`;

  beforeEach(async () => {
    school = await createTestInstitution();
    otherSchool = await createTestInstitution();
    superAdmin = await createTestUser(ROLES.SUPER_ADMIN);
    admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: school._id });
    otherAdmin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: otherSchool._id });
    teacher = await createTestUser(ROLES.TEACHER, { institution: school._id });
    studentEmail = "ravi@example.com";
    student = await createTestUser(ROLES.STUDENT, { institution: school._id, email: studentEmail, name: "Ravi Kumar" });
  });

  const attempt = (status, number) => ({
    quiz: "665f1c2b9a1d4e0012345698", user: student.user._id, institution: school._id, attemptNumber: number, status,
    questions: [{ question: "665f1c2b9a1d4e0012345601", text: "Q?", options: [{ _id: "665f1c2b9a1d4e0012345611", text: "A" }], correctOption: "665f1c2b9a1d4e0012345611", explanation: "E", marks: 1, order: 1 }],
    passingScore: 50, totalMarks: 1, startedAt: new Date(),
    ...(status === "submitted" && { scoreObtained: 1, percentage: 100, passed: true, submittedAt: new Date() }),
  });

  it("needs the person's email typed to confirm, and changes nothing otherwise", async () => {
    const res = await call("POST", anonymisePath(school, "students", student.user), admin.cookie, { confirmEmail: "someone@else.com" });
    assert.equal(res.status, 400);
    assert.equal((await User.findById(student.user._id)).name, "Ravi Kumar");
    assert.equal((await call("POST", anonymisePath(school, "students", student.user), admin.cookie, {})).status, 400);
  });

  it("removes name, email and password, ends sessions, and keeps anonymised results", async () => {
    await QuizAttempt.create(attempt("submitted", 1));
    await QuizAttempt.create(attempt("in_progress", 2));
    await LearningProgress.create({ user: student.user._id, module: "665f1c2b9a1d4e0012345699", institution: school._id, completionPercentage: 100 });

    const res = await call("POST", anonymisePath(school, "students", student.user), admin.cookie, { confirmEmail: "RAVI@example.com " });
    assert.equal(res.status, 200, res.text);

    const stored = await User.findById(student.user._id).select("+password").lean();
    assert.equal(stored.name, ANONYMISED_NAME);
    assert.equal(stored.email, `deleted-${student.user._id}@anonymised.invalid`);
    assert.equal(stored.isActive, false);
    assert.ok(stored.anonymisedAt);
    assert.equal(JSON.stringify(stored).includes("Ravi"), false);
    assert.equal(JSON.stringify(stored).includes(studentEmail), false);

    assert.equal((await call("GET", "/api/auth/me", student.cookie)).status, 401, "existing sessions end");
    assert.equal(await loginCookie(studentEmail, TEST_PASSWORD), null, "the old login no longer works");

    // Finished results stay for statistics; the unfinished attempt is gone; progress stays.
    assert.deepEqual((await QuizAttempt.find({ user: student.user._id }).lean()).map((a) => a.status), ["submitted"]);
    assert.equal(await LearningProgress.countDocuments({ user: student.user._id }), 1);

    // No longer listed, counted or manageable.
    const list = await call("GET", `/api/institutions/${school._id}/students`, admin.cookie);
    assert.equal(list.body.users.length, 0);
    assert.equal((await call("GET", `/api/institutions/${school._id}/stats`, admin.cookie)).body.stats.students.total, 0);
    for (const [method, suffix, body] of [
      ["PATCH", "", { isActive: true }],
      ["POST", "/reset-password", undefined],
      ["GET", "/export", undefined],
      ["POST", "/anonymise", { confirmEmail: stored.email }],
    ]) {
      const r = await call(method, `/api/institutions/${school._id}/students/${student.user._id}${suffix}`, admin.cookie, body);
      assert.equal(r.status, 404, `${method} ${suffix}`);
    }
  });

  it("follows institution isolation and role permissions", async () => {
    const path = anonymisePath(school, "students", student.user);
    const body = { confirmEmail: studentEmail };
    assert.equal((await call("POST", path, otherAdmin.cookie, body)).status, 404);
    assert.equal((await call("POST", path, teacher.cookie, body)).status, 403);
    assert.equal((await call("POST", path, student.cookie, body)).status, 403);
    assert.equal(
      (await call("POST", anonymisePath(school, "admins", admin.user), admin.cookie, { confirmEmail: admin.user.email })).status,
      403,
      "institution admins can't delete admins"
    );
    assert.equal((await User.findById(student.user._id)).anonymisedAt, null);
  });

  it("super admins can delete public learners but not super admin accounts", async () => {
    await call("POST", "/api/auth/register", undefined, person("public@example.com"));
    const learner = await User.findOne({ email: "public@example.com" });
    const res = await call("POST", `/api/users/${learner._id}/anonymise`, superAdmin.cookie, { confirmEmail: "public@example.com" });
    assert.equal(res.status, 200);

    const self = await call("POST", `/api/users/${superAdmin.user._id}/anonymise`, superAdmin.cookie, { confirmEmail: superAdmin.user.email });
    assert.equal(self.status, 403);
    const other = await createTestUser(ROLES.SUPER_ADMIN);
    const otherRes = await call("POST", `/api/users/${other.user._id}/anonymise`, superAdmin.cookie, { confirmEmail: other.user.email });
    assert.equal(otherRes.status, 403);
  });
});

describe("retention of deactivated accounts", () => {
  it("deactivating records the date; reactivating clears it", async () => {
    const school = await createTestInstitution();
    const admin = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: school._id });
    const { user } = await createTestUser(ROLES.STUDENT, { institution: school._id });
    const path = `/api/institutions/${school._id}/students/${user._id}`;

    await call("PATCH", path, admin.cookie, { isActive: false });
    assert.ok((await User.findById(user._id)).deactivatedAt instanceof Date);
    await call("PATCH", path, admin.cookie, { name: "New Name" });
    assert.ok((await User.findById(user._id)).deactivatedAt, "other edits keep the date");
    await call("PATCH", path, admin.cookie, { isActive: true });
    assert.equal((await User.findById(user._id)).deactivatedAt, null);
  });

  it("finds accounts past the period, never active accounts or super admins", async () => {
    const now = new Date("2027-06-01T00:00:00Z");
    const daysAgo = (days) => new Date(now.getTime() - days * 86_400_000);
    const make = async (role, fields) => (await createTestUser(role)).user.updateOne(fields).then(() => null);
    const old = await createTestUser(ROLES.STUDENT);
    await old.user.updateOne({ isActive: false, deactivatedAt: daysAgo(400) });
    const recent = await createTestUser(ROLES.STUDENT);
    await recent.user.updateOne({ isActive: false, deactivatedAt: daysAgo(10) });
    const undated = await createTestUser(ROLES.TEACHER);
    await undated.user.updateOne({ isActive: false });
    await make(ROLES.SUPER_ADMIN, { isActive: false, deactivatedAt: daysAgo(900) });
    await make(ROLES.STUDENT, { isActive: true });

    const { due, undated: noDate } = await findRetentionCandidates({ retentionDays: 365, now });
    assert.deepEqual(due.map((u) => String(u._id)), [String(old.user._id)]);
    assert.deepEqual(noDate.map((u) => String(u._id)), [String(undated.user._id)]);

    await anonymiseUser(due[0], now);
    assert.equal((await findRetentionCandidates({ retentionDays: 365, now })).due.length, 0, "anonymised accounts are done");
  });
});
