import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import Class from "../../src/modules/classes/class.model.js";
import LearningProgress from "../../src/modules/progress/progress.model.js";
import QuizAttempt from "../../src/modules/quizzes/quizAttempt.model.js";
import SimulationRun from "../../src/modules/simulations/simulationRun.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { classApi } from "../helpers/classFixtures.js";
import { createTestInstitution, createTestUser } from "../helpers/fixtures.js";
import { startTestServer } from "../helpers/http.js";

let api, h;
let schoolA, schoolB, superAdmin, adminA, adminB, teacherA, teacherA2, studentA1, studentA2, studentB;

const reqAs = (method, path, account, body) =>
  api.request(method, path, {
    cookie: account?.cookie,
    ...(body !== undefined && { body }),
  });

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
  studentA1 = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
  studentA2 = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
  studentB = await createTestUser(ROLES.STUDENT, { institution: schoolB._id });
});

describe("reports API", () => {
  it("enforces teacher class isolation and student detail scoping", async () => {
    const mine = await h.createClass(adminA, schoolA, {
      name: "Mine",
      teachers: [String(teacherA.user._id)],
      students: [String(studentA1.user._id)],
    });
    const other = await h.createClass(adminA, schoolA, {
      name: "Other",
      teachers: [String(teacherA2.user._id)],
      students: [String(studentA2.user._id)],
    });

    const ok = await reqAs("GET", `/api/reports/teacher/classes/${mine._id}`, teacherA);
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal(ok.body.data.students.length, 1);

    const forbiddenClass = await reqAs("GET", `/api/reports/teacher/classes/${other._id}`, teacherA);
    assert.equal(forbiddenClass.status, 404);

    const crossStudent = await reqAs(
      "GET",
      `/api/reports/teacher/classes/${mine._id}/students/${studentA2.user._id}`,
      teacherA
    );
    assert.equal(crossStudent.status, 404);
  });

  it("rejects impossible calendar dates and inverted ranges", async () => {
    const badCalendar = await reqAs("GET", "/api/reports/platform?from=2026-02-30", superAdmin);
    assert.equal(badCalendar.status, 400, JSON.stringify(badCalendar.body));

    const inverted = await reqAs(
      "GET",
      "/api/reports/platform?from=2026-05-10&to=2026-05-01",
      superAdmin
    );
    assert.equal(inverted.status, 400, JSON.stringify(inverted.body));
  });

  it("computes attempt-weighted quiz averages and deduplicated institution summaries across pages", async () => {
    const cls1 = await h.createClass(adminA, schoolA, {
      name: "C1",
      academicYear: "2026-2027",
      teachers: [String(teacherA.user._id)],
      students: [String(studentA1.user._id)],
    });
    const cls2 = await h.createClass(adminA, schoolA, {
      name: "C2",
      academicYear: "2027-2028",
      teachers: [String(teacherA.user._id)],
      students: [String(studentA1.user._id), String(studentA2.user._id)],
    });
    assert.ok(cls1._id && cls2._id);

    await QuizAttempt.create([
      {
        quiz: studentA1.user._id,
        user: studentA1.user._id,
        institution: schoolA._id,
        attemptNumber: 1,
        status: "submitted",
        questions: [],
        passingScore: 50,
        totalMarks: 10,
        percentage: 100,
        passed: true,
        startedAt: new Date("2026-06-01T10:00:00Z"),
        submittedAt: new Date("2026-06-01T10:10:00Z"),
      },
      {
        quiz: studentA2.user._id,
        user: studentA2.user._id,
        institution: schoolA._id,
        attemptNumber: 1,
        status: "submitted",
        questions: [],
        passingScore: 50,
        totalMarks: 10,
        percentage: 40,
        passed: false,
        startedAt: new Date("2026-06-01T10:00:00Z"),
        submittedAt: new Date("2026-06-01T10:10:00Z"),
      },
      {
        quiz: studentA2.user._id,
        user: studentA2.user._id,
        institution: schoolA._id,
        attemptNumber: 2,
        status: "submitted",
        questions: [],
        passingScore: 50,
        totalMarks: 10,
        percentage: 40,
        passed: false,
        startedAt: new Date("2026-06-01T11:00:00Z"),
        submittedAt: new Date("2026-06-01T11:10:00Z"),
      },
    ]);

    const res = await reqAs("GET", "/api/reports/institution?page=1&limit=1", adminA);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.classes.length, 1);
    assert.equal(res.body.data.summary.uniqueStudentsCount, 2);
    assert.equal(res.body.data.summary.quizAvgPct, 60);

    const foreign = await reqAs(
      "GET",
      `/api/reports/institution?institutionId=${schoolA._id}`,
      adminB
    );
    assert.equal(foreign.status, 404);
  });

  it("keeps super-admin platform reports aggregate-only and includes simulation run states", async () => {
    await LearningProgress.create({
      user: studentB.user._id,
      module: schoolB._id,
      institution: schoolB._id,
      completionPercentage: 100,
      lastAccessedAt: new Date("2026-06-01T12:00:00Z"),
      completedAt: new Date("2026-06-01T12:00:00Z"),
    });
    await SimulationRun.create({
      simulation: schoolB._id,
      user: studentB.user._id,
      institution: schoolB._id,
      runNumber: 1,
      status: "in_progress",
      startScene: "s1",
      scenes: [],
      currentScene: "s1",
      maxPoints: 10,
      startedAt: new Date("2026-06-01T12:00:00Z"),
    });

    const res = await reqAs("GET", "/api/reports/platform", superAdmin);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.activity.simulationRunsStarted, 1);
    assert.equal(res.body.data.activity.simulationRunsInProgress, 1);
    assert.equal(res.body.data.activity.simulationRunsCompleted, 0);
    assert.equal(JSON.stringify(res.body.data).includes(studentB.user.email), false);
    assert.equal(await Class.countDocuments({}), 0);
  });
});
