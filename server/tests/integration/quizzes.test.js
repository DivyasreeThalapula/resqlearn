import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import createApp from "../../src/app.js";
import Institution from "../../src/modules/institutions/institution.model.js";
import Quiz from "../../src/modules/quizzes/quiz.model.js";
import QuizAttempt from "../../src/modules/quizzes/quizAttempt.model.js";
import QuizQuestion from "../../src/modules/quizzes/quizQuestion.model.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestInstitution, createTestUser } from "../helpers/fixtures.js";
import { startTestServer } from "../helpers/http.js";

let api;
let n = 0;
let schoolA, schoolB, superAdmin, superAdmin2, adminA, adminB, teacherA, studentA, studentA2, studentB, publicStudent;
let globalModule, moduleA, moduleB;

const call = (method, path, cookie, body) => api.request(method, path, { cookie, body });

const publishedModule = async (as, extra = {}) => {
  n += 1;
  const created = await call("POST", "/api/modules", as.cookie, {
    title: `Module ${n}`,
    description: "Practical steps to stay safe.",
    category: "fire",
    difficulty: "beginner",
    estimatedDuration: 10,
    ...extra,
  });
  assert.equal(created.status, 201, created.text);
  const id = created.body.module.id;
  await call("POST", `/api/modules/${id}/lessons`, as.cookie, { title: "Lesson one", contentType: "text", content: "Text.", estimatedDuration: 5 });
  const reviewer = as === superAdmin ? superAdmin2 : superAdmin;
  assert.equal((await call("POST", `/api/modules/${id}/review/submit`, as.cookie, {})).status, 200);
  assert.equal((await call("POST", `/api/modules/${id}/review/approve`, reviewer.cookie, {})).status, 200);
  return id;
};

const quizBody = (moduleId, extra = {}) => {
  n += 1;
  return { learningModule: moduleId, title: `Quiz ${n}`, ...extra };
};
const createQuiz = async (as, moduleId, extra) => {
  const res = await call("POST", "/api/quizzes", as.cookie, quizBody(moduleId, extra));
  assert.equal(res.status, 201, res.text);
  return res.body.quiz;
};
const questionBody = (extra = {}) => ({
  text: "What should you do first?",
  options: ["Option A", "Option B", "Option C", "Option D"],
  correctOptionIndex: 1,
  explanation: "Option B is the safe choice.",
  ...extra,
});
const addQuestion = async (as, quizId, extra) => {
  const res = await call("POST", `/api/quizzes/${quizId}/questions`, as.cookie, questionBody(extra));
  assert.equal(res.status, 201, res.text);
  return res.body.question;
};
/** A published quiz with questions worth `marks` (e.g. [1, 2, 3]). Returns the quiz and its manager view of questions. */
const publishedQuiz = async (as, moduleId, { marks = [1], ...settings } = {}) => {
  const quiz = await createQuiz(as, moduleId, settings);
  const questions = [];
  for (const m of marks) questions.push(await addQuestion(as, quiz.id, { marks: m, text: `Question worth ${m} mark(s)?` }));
  const reviewer = as === superAdmin ? superAdmin2 : superAdmin;
  assert.equal((await call("POST", `/api/quizzes/${quiz.id}/review/submit`, as.cookie, {})).status, 200);
  assert.equal((await call("POST", `/api/quizzes/${quiz.id}/review/approve`, reviewer.cookie, {})).status, 200);
  return { quiz, questions };
};
const start = (as, quizId) => call("POST", `/api/quizzes/${quizId}/attempts`, as.cookie);
const answer = (as, attemptId, questionId, optionId) =>
  call("PUT", `/api/quiz-attempts/${attemptId}/answers`, as.cookie, { questionId, optionId });
const submit = (as, attemptId) => call("POST", `/api/quiz-attempts/${attemptId}/submit`, as.cookie);
const wrongOption = (q) => q.options.find((o) => o.id !== q.correctOptionId).id;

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
  superAdmin2 = await createTestUser(ROLES.SUPER_ADMIN);
  adminA = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: schoolA._id });
  adminB = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: schoolB._id });
  teacherA = await createTestUser(ROLES.TEACHER, { institution: schoolA._id });
  studentA = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
  studentA2 = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
  studentB = await createTestUser(ROLES.STUDENT, { institution: schoolB._id });
  publicStudent = await createTestUser(ROLES.STUDENT);
  globalModule = await publishedModule(superAdmin, { scope: "global" });
  moduleA = await publishedModule(adminA);
  moduleB = await publishedModule(adminB);
});

describe("creating quizzes", () => {
  it("super admin: a quiz in a global module is global", async () => {
    const quiz = await createQuiz(superAdmin, globalModule, { passingScore: 70, maxAttempts: 2, timeLimitMinutes: 10 });
    assert.deepEqual(
      [quiz.scope, quiz.institution, quiz.status, quiz.totalMarks, quiz.questionCount, quiz.passingScore, quiz.maxAttempts, quiz.timeLimitMinutes],
      ["global", null, "draft", 0, 0, 70, 2, 10]
    );
  });

  it("super admin: a quiz in an institution module belongs to that institution", async () => {
    const quiz = await createQuiz(superAdmin, moduleB);
    assert.equal(quiz.scope, "institution");
    assert.equal(quiz.institution, String(schoolB._id));
  });

  it("institution admin: only in their own institution's modules", async () => {
    assert.equal((await createQuiz(adminA, moduleA)).institution, String(schoolA._id));
    assert.equal((await call("POST", "/api/quizzes", adminA.cookie, quizBody(globalModule))).status, 403, "global module");
    assert.equal((await call("POST", "/api/quizzes", adminA.cookie, quizBody(moduleB))).status, 404, "other institution's module");
    assert.equal((await call("POST", "/api/quizzes", adminA.cookie, quizBody(String(new mongoose.Types.ObjectId())))).status, 404);
    assert.equal(await Quiz.countDocuments(), 1);
  });

  it("ownership can't be chosen by the client (403)", async () => {
    for (const extra of [{ scope: "global" }, { institution: String(schoolB._id) }, { status: "published" }, { totalMarks: 50 }]) {
      assert.equal((await call("POST", "/api/quizzes", superAdmin.cookie, quizBody(moduleA, extra))).status, 403, JSON.stringify(extra));
    }
    assert.equal(await Quiz.countDocuments(), 0);
  });

  it("rejects invalid settings (400) and duplicate titles in a module (409)", async () => {
    const bad = await call("POST", "/api/quizzes", adminA.cookie, quizBody(moduleA, { passingScore: 150, maxAttempts: 0, timeLimitMinutes: 2.5 }));
    assert.equal(bad.status, 400);
    assert.deepEqual(bad.body.details.map((d) => d.field).sort(), ["maxAttempts", "passingScore", "timeLimitMinutes"]);

    await createQuiz(adminA, moduleA, { title: "Fire Check" });
    assert.equal((await call("POST", "/api/quizzes", adminA.cookie, { learningModule: moduleA, title: " fire   CHECK" })).status, 409);
    const otherModule = await publishedModule(adminA);
    await createQuiz(adminA, otherModule, { title: "Fire Check" });
  });

  it("can't be created by teachers or students, or in a deactivated institution's module", async () => {
    for (const as of [teacherA, studentA]) assert.equal((await call("POST", "/api/quizzes", as.cookie, quizBody(moduleA))).status, 403);
    await Institution.updateOne({ _id: schoolB._id }, { isActive: false });
    assert.equal((await call("POST", "/api/quizzes", superAdmin.cookie, quizBody(moduleB))).status, 409);
  });
});

describe("visibility", () => {
  beforeEach(async () => {
    await publishedQuiz(superAdmin, globalModule, { title: "Global quiz" });
    await createQuiz(superAdmin, globalModule, { title: "Global draft" });
    await publishedQuiz(adminA, moduleA, { title: "A quiz" });
    await createQuiz(adminA, moduleA, { title: "A draft" });
    await publishedQuiz(adminB, moduleB, { title: "B quiz" });
  });
  const titles = async (as, query = "") =>
    (await call("GET", `/api/quizzes?limit=50${query}`, as.cookie)).body.quizzes.map((q) => q.title).sort();

  it("learners see published global quizzes and their own institution's", async () => {
    assert.deepEqual(await titles(studentA), ["A quiz", "Global quiz"]);
    assert.deepEqual(await titles(teacherA), ["A quiz", "Global quiz"]);
    assert.deepEqual(await titles(studentB), ["B quiz", "Global quiz"]);
    assert.deepEqual(await titles(publicStudent), ["Global quiz"]);
  });

  it("institution admins also see their own drafts; super admins see everything", async () => {
    assert.deepEqual(await titles(adminA), ["A draft", "A quiz", "Global quiz"]);
    assert.equal((await titles(superAdmin)).length, 5);
    assert.deepEqual(await titles(superAdmin, "&status=draft"), ["A draft", "Global draft"]);
  });

  it("hidden quizzes answer 404 by ID; the module filter works", async () => {
    const ids = Object.fromEntries((await Quiz.find()).map((q) => [q.title, String(q._id)]));
    for (const title of ["A draft", "B quiz", "Global draft"]) {
      assert.equal((await call("GET", `/api/quizzes/${ids[title]}`, studentA.cookie)).status, 404, title);
    }
    assert.deepEqual(await titles(studentA, `&module=${moduleA}`), ["A quiz"]);
  });

  it("a quiz disappears for learners when its module is unpublished", async () => {
    await call("PATCH", `/api/modules/${moduleA}/status`, adminA.cookie, { status: "draft" });
    assert.deepEqual(await titles(studentA), ["Global quiz"]);
    const quizA = await Quiz.findOne({ title: "A quiz" });
    assert.equal((await call("GET", `/api/quizzes/${quizA._id}`, studentA.cookie)).status, 404);
  });

  it("deactivated institutions (403) and accounts (401) keep their Phase 2 restrictions", async () => {
    await Institution.updateOne({ _id: schoolA._id }, { isActive: false });
    assert.equal((await call("GET", "/api/quizzes", studentA.cookie)).status, 403);
    await User.updateOne({ _id: studentB.user._id }, { isActive: false });
    assert.equal((await call("GET", "/api/quizzes", studentB.cookie)).status, 401);
  });
});

describe("managing quizzes and questions", () => {
  it("publishing needs a question", async () => {
    const quiz = await createQuiz(adminA, moduleA);
    assert.equal((await call("POST", `/api/quizzes/${quiz.id}/review/submit`, adminA.cookie, {})).status, 409);
    await addQuestion(adminA, quiz.id);
    assert.equal((await call("POST", `/api/quizzes/${quiz.id}/review/submit`, adminA.cookie, {})).body.quiz.status, "in_review");
    assert.equal((await call("POST", `/api/quizzes/${quiz.id}/review/approve`, superAdmin.cookie, {})).body.quiz.status, "published");
  });

  it("question CRUD keeps totals in step; managers see the answer key", async () => {
    const quiz = await createQuiz(adminA, moduleA);
    const q1 = await addQuestion(adminA, quiz.id, { marks: 2 });
    const q2 = await addQuestion(adminA, quiz.id, { marks: 3 });
    assert.equal(q1.correctOptionIndex, 1);
    let stored = await Quiz.findById(quiz.id);
    assert.deepEqual([stored.totalMarks, stored.questionCount], [5, 2]);

    const edited = await call("PATCH", `/api/quizzes/${quiz.id}/questions/${q1.id}`, adminA.cookie, { marks: 4, correctOptionIndex: 3 });
    assert.equal(edited.body.question.correctOptionIndex, 3);
    const optionsOnly = await call("PATCH", `/api/quizzes/${quiz.id}/questions/${q1.id}`, adminA.cookie, { options: ["w", "x", "y", "z"] });
    assert.equal(optionsOnly.status, 400, "new options need a correct index");
    stored = await Quiz.findById(quiz.id);
    assert.deepEqual([stored.totalMarks, stored.questionCount], [7, 2]);

    await call("DELETE", `/api/quizzes/${quiz.id}/questions/${q1.id}`, adminA.cookie);
    stored = await Quiz.findById(quiz.id);
    assert.deepEqual([stored.totalMarks, stored.questionCount], [3, 1]);
    assert.equal((await QuizQuestion.findById(q2.id)).order, 1, "renumbered");
  });

  it("reorders with a complete list only", async () => {
    const quiz = await createQuiz(adminA, moduleA);
    const [a, b, c] = [await addQuestion(adminA, quiz.id), await addQuestion(adminA, quiz.id), await addQuestion(adminA, quiz.id)];
    const path = `/api/quizzes/${quiz.id}/questions/order`;
    const res = await call("PUT", path, adminA.cookie, { questionIds: [c.id, a.id, b.id] });
    assert.deepEqual(res.body.questions.map((q) => [q.id, q.order]), [[c.id, 1], [a.id, 2], [b.id, 3]]);
    assert.equal((await call("PUT", path, adminA.cookie, { questionIds: [a.id, b.id] })).status, 400);
  });

  it("deleting: drafts go with their questions; quizzes with attempts are kept; modules with quizzes are kept", async () => {
    const draft = await createQuiz(adminA, moduleA);
    await addQuestion(adminA, draft.id);
    assert.equal((await call("DELETE", `/api/quizzes/${draft.id}`, adminA.cookie)).status, 200);
    assert.equal(await QuizQuestion.countDocuments({ quiz: draft.id }), 0);

    const { quiz } = await publishedQuiz(adminA, moduleA);
    await start(studentA, quiz.id);
    assert.equal((await call("DELETE", `/api/quizzes/${quiz.id}`, adminA.cookie)).status, 409);
    assert.equal((await call("DELETE", `/api/modules/${moduleA}`, adminA.cookie)).status, 409, "module with quizzes");
    assert.ok(await Quiz.exists({ _id: quiz.id }));
  });

  it("locks questions and scoring settings once anyone has attempted the quiz (titles can still change)", async () => {
    const { quiz, questions } = await publishedQuiz(adminA, moduleA, { marks: [1, 1] });
    await start(studentA, quiz.id);
    const base = `/api/quizzes/${quiz.id}`;
    assert.equal((await call("POST", `${base}/questions`, adminA.cookie, questionBody())).status, 409);
    assert.equal((await call("PATCH", `${base}/questions/${questions[0].id}`, adminA.cookie, { marks: 5 })).status, 409);
    assert.equal((await call("DELETE", `${base}/questions/${questions[0].id}`, adminA.cookie)).status, 409);
    assert.equal((await call("PUT", `${base}/questions/order`, adminA.cookie, { questionIds: [questions[1].id, questions[0].id] })).status, 409);
    assert.equal((await call("PATCH", base, adminA.cookie, { passingScore: 10 })).status, 409);
    assert.equal((await call("PATCH", base, adminA.cookie, { title: "Renamed quiz" })).status, 200);
    assert.equal((await call("GET", base, adminA.cookie)).body.quiz.isLocked, true);
  });

  it("institution admins can't manage global or other institutions' quizzes; learners can't manage any", async () => {
    const { quiz: globalQuiz } = await publishedQuiz(superAdmin, globalModule);
    const bQuiz = await createQuiz(adminB, moduleB);
    assert.equal((await call("PATCH", `/api/quizzes/${globalQuiz.id}`, adminA.cookie, { title: "Hijack" })).status, 403);
    assert.equal((await call("DELETE", `/api/quizzes/${globalQuiz.id}`, adminA.cookie)).status, 403);
    assert.equal((await call("GET", `/api/quizzes/${globalQuiz.id}/questions`, adminA.cookie)).status, 403);
    assert.equal((await call("PATCH", `/api/quizzes/${bQuiz.id}`, adminA.cookie, { title: "Hijack" })).status, 404);

    const { quiz: aQuiz, questions } = await publishedQuiz(adminA, moduleA);
    for (const as of [teacherA, studentA]) {
      assert.equal((await call("PATCH", `/api/quizzes/${aQuiz.id}`, as.cookie, { title: "Hijack" })).status, 403);
      assert.equal((await call("GET", `/api/quizzes/${aQuiz.id}/questions`, as.cookie)).status, 403, "no answer keys for learners");
      assert.equal((await call("POST", `/api/quizzes/${aQuiz.id}/questions`, as.cookie, questionBody())).status, 403);
      assert.equal((await call("DELETE", `/api/quizzes/${aQuiz.id}/questions/${questions[0].id}`, as.cookie)).status, 403);
      assert.equal((await call("PATCH", `/api/quizzes/${aQuiz.id}/status`, as.cookie, { status: "draft" })).status, 403);
    }
  });
});

describe("attempts", () => {
  it("start: questions without answers; starting again continues the same attempt", async () => {
    const { quiz } = await publishedQuiz(adminA, moduleA, { marks: [1, 2] });
    const first = await start(studentA, quiz.id);
    assert.equal(first.status, 201);
    assert.equal(first.body.attempt.attemptNumber, 1);
    assert.equal(first.body.attempt.questions.length, 2);
    for (const secret of ["correctOption", "explanation", "isCorrect", "scoreObtained"]) {
      assert.equal(first.text.includes(secret), false, secret);
    }
    const again = await start(studentA, quiz.id);
    assert.equal(again.status, 200);
    assert.equal(again.body.attempt.id, first.body.attempt.id);
    const view = await call("GET", `/api/quiz-attempts/${first.body.attempt.id}`, studentA.cookie);
    assert.equal(view.text.includes("correctOption"), false);
  });

  it("only students and teachers take quizzes; only visible published quizzes", async () => {
    const { quiz } = await publishedQuiz(adminA, moduleA);
    assert.equal((await start(adminA, quiz.id)).status, 403);
    assert.equal((await start(studentB, quiz.id)).status, 404);
    assert.equal((await start(teacherA, quiz.id)).status, 201);
    const draft = await createQuiz(adminA, moduleA);
    await addQuestion(adminA, draft.id);
    assert.equal((await start(studentA, draft.id)).status, 404);
  });

  it("saves answers and rejects questions or options that don't belong", async () => {
    const { quiz, questions } = await publishedQuiz(adminA, moduleA, { marks: [1, 1] });
    const other = await publishedQuiz(adminA, moduleA);
    const attempt = (await start(studentA, quiz.id)).body.attempt;
    const [q1, q2] = questions;

    const saved = await answer(studentA, attempt.id, q1.id, q1.correctOptionId);
    assert.equal(saved.status, 200);
    assert.equal(saved.body.answers[q1.id], q1.correctOptionId);
    assert.equal((await answer(studentA, attempt.id, q1.id, null)).body.answers[q1.id], undefined, "cleared");

    assert.equal((await answer(studentA, attempt.id, other.questions[0].id, other.questions[0].correctOptionId)).status, 400, "question from another quiz");
    assert.equal((await answer(studentA, attempt.id, q1.id, q2.correctOptionId)).status, 400, "option of another question");
    const withScore = await call("PUT", `/api/quiz-attempts/${attempt.id}/answers`, studentA.cookie, { questionId: q1.id, optionId: q1.correctOptionId, isCorrect: true });
    assert.equal(withScore.status, 400);
  });

  it("scores correct, incorrect and partial answers by marks, and decides pass/fail on the server", async () => {
    const { quiz, questions } = await publishedQuiz(adminA, moduleA, { marks: [1, 2, 3], passingScore: 50, maxAttempts: 3 });
    const run = async (choices) => {
      const attempt = (await start(studentA, quiz.id)).body.attempt;
      for (const [i, correct] of choices.entries()) {
        if (correct === null) continue;
        await answer(studentA, attempt.id, questions[i].id, correct ? questions[i].correctOptionId : wrongOption(questions[i]));
      }
      return (await submit(studentA, attempt.id)).body.attempt;
    };

    const all = await run([true, true, true]);
    assert.deepEqual([all.scoreObtained, all.totalMarks, all.percentage, all.passed, all.status], [6, 6, 100, true, "submitted"]);

    const partial = await run([false, null, true]);
    assert.deepEqual([partial.scoreObtained, partial.percentage, partial.passed], [3, 50, true], "exactly the passing score");
    assert.deepEqual(partial.questions.map((q) => q.marksAwarded), [0, 0, 3]);
    assert.equal(partial.questions[0].correctOptionId, questions[0].correctOptionId);
    assert.equal(partial.questions[0].selectedOptionId, wrongOption(questions[0]));
    assert.equal(partial.questions[1].selectedOptionId, null);
    assert.equal(partial.questions[0].explanation, "Option B is the safe choice.");

    const none = await run([false, false, false]);
    assert.deepEqual([none.scoreObtained, none.percentage, none.passed], [0, 0, false]);
  });

  it("enforces the maximum number of attempts", async () => {
    const { quiz } = await publishedQuiz(adminA, moduleA, { maxAttempts: 2 });
    for (let i = 0; i < 2; i += 1) {
      const attempt = (await start(studentA, quiz.id)).body.attempt;
      await submit(studentA, attempt.id);
    }
    const third = await start(studentA, quiz.id);
    assert.equal(third.status, 409);
    assert.equal(await QuizAttempt.countDocuments({ user: studentA.user._id }), 2);
    assert.equal((await call("GET", `/api/quizzes/${quiz.id}`, studentA.cookie)).body.quiz.myAttempts.remaining, 0);
  });

  it("counts a duplicate or simultaneous submission only once", async () => {
    const { quiz, questions } = await publishedQuiz(adminA, moduleA, { marks: [2] });
    const attempt = (await start(studentA, quiz.id)).body.attempt;
    await answer(studentA, attempt.id, questions[0].id, questions[0].correctOptionId);

    const [a, b] = await Promise.all([submit(studentA, attempt.id), submit(studentA, attempt.id)]);
    assert.deepEqual([a.status, b.status].sort(), [200, 409]);
    assert.equal((await submit(studentA, attempt.id)).status, 409, "submitting again later");
    assert.equal((await answer(studentA, attempt.id, questions[0].id, wrongOption(questions[0]))).status, 409, "no changes after submitting");

    const stored = await QuizAttempt.findById(attempt.id);
    assert.deepEqual([stored.status, stored.scoreObtained, stored.passed], ["submitted", 2, true]);
    assert.equal(await QuizAttempt.countDocuments(), 1);
  });

  it("starting twice at once creates only one attempt", async () => {
    const { quiz } = await publishedQuiz(adminA, moduleA);
    const results = await Promise.all([start(studentA, quiz.id), start(studentA, quiz.id), start(studentA, quiz.id)]);
    assert.equal(new Set(results.map((r) => r.body.attempt.id)).size, 1);
    assert.equal(await QuizAttempt.countDocuments(), 1);
  });

  it("enforces the time limit on the server: saving stops and saved answers are marked as expired", async () => {
    const { quiz, questions } = await publishedQuiz(adminA, moduleA, { marks: [1, 1], timeLimitMinutes: 5 });
    const attempt = (await start(studentA, quiz.id)).body.attempt;
    assert.ok(new Date(attempt.expiresAt) > new Date());
    await answer(studentA, attempt.id, questions[0].id, questions[0].correctOptionId);

    // Time runs out (simulated by moving the server-side deadline into the past).
    await QuizAttempt.updateOne({ _id: attempt.id }, { expiresAt: new Date(Date.now() - 1000) });

    const late = await answer(studentA, attempt.id, questions[1].id, questions[1].correctOptionId);
    assert.equal(late.status, 409);
    assert.match(late.body.message, /Time is up/);

    const result = await submit(studentA, attempt.id);
    assert.equal(result.status, 200);
    assert.deepEqual([result.body.attempt.status, result.body.attempt.scoreObtained, result.body.attempt.percentage], ["expired", 1, 50]);
    assert.equal((await submit(studentA, attempt.id)).body.attempt.scoreObtained, 1, "still marked once");
  });

  it("an expired attempt in progress is closed the next time it is looked at", async () => {
    const { quiz } = await publishedQuiz(adminA, moduleA, { timeLimitMinutes: 1, maxAttempts: 2 });
    const attempt = (await start(studentA, quiz.id)).body.attempt;
    await QuizAttempt.updateOne({ _id: attempt.id }, { expiresAt: new Date(Date.now() - 1000) });
    const next = await start(studentA, quiz.id);
    assert.equal(next.status, 201, "a new attempt, because the old one expired");
    assert.equal(next.body.attempt.attemptNumber, 2);
    assert.equal((await QuizAttempt.findById(attempt.id)).status, "expired");
  });

  it("stops saving if the quiz is unpublished during an attempt", async () => {
    const { quiz, questions } = await publishedQuiz(adminA, moduleA);
    const attempt = (await start(studentA, quiz.id)).body.attempt;
    await call("PATCH", `/api/quizzes/${quiz.id}/status`, adminA.cookie, { status: "draft" });
    assert.equal((await answer(studentA, attempt.id, questions[0].id, questions[0].correctOptionId)).status, 404);
  });

  it("refuses a submission carrying scores", async () => {
    const { quiz } = await publishedQuiz(adminA, moduleA);
    const attempt = (await start(studentA, quiz.id)).body.attempt;
    const forged = await call("POST", `/api/quiz-attempts/${attempt.id}/submit`, studentA.cookie, { scoreObtained: 1, passed: true });
    assert.equal(forged.status, 400);
    assert.equal((await QuizAttempt.findById(attempt.id)).status, "in_progress");
  });
});

describe("attempt privacy and results", () => {
  it("other learners can't read, answer or submit someone else's attempt (404)", async () => {
    const { quiz, questions } = await publishedQuiz(adminA, moduleA);
    const attempt = (await start(studentA, quiz.id)).body.attempt;
    const path = `/api/quiz-attempts/${attempt.id}`;
    assert.equal((await call("GET", path, studentA2.cookie)).status, 404);
    assert.equal((await answer(studentA2, attempt.id, questions[0].id, questions[0].correctOptionId)).status, 404);
    assert.equal((await submit(studentA2, attempt.id)).status, 404);
    assert.equal((await call("GET", path, studentB.cookie)).status, 404);
    assert.equal((await QuizAttempt.findById(attempt.id)).status, "in_progress");
  });

  it("history shows only your own attempts", async () => {
    const { quiz } = await publishedQuiz(superAdmin, globalModule);
    await submit(studentA, (await start(studentA, quiz.id)).body.attempt.id);
    await submit(studentB, (await start(studentB, quiz.id)).body.attempt.id);
    const mine = await call("GET", "/api/quiz-attempts", studentA.cookie);
    assert.equal(mine.body.attempts.length, 1);
    assert.equal(mine.body.attempts[0].quizTitle, quiz.title);
    assert.equal((await call("GET", "/api/quiz-attempts", adminA.cookie)).status, 403, "history is for learners");
  });

  it("institution admins see only their institution's results, even on global quizzes; super admins see all", async () => {
    const { quiz } = await publishedQuiz(superAdmin, globalModule);
    const attemptA = (await start(studentA, quiz.id)).body.attempt;
    await submit(studentA, attemptA.id);
    const attemptB = (await start(studentB, quiz.id)).body.attempt;
    await submit(studentB, attemptB.id);

    const forA = await call("GET", `/api/quizzes/${quiz.id}/results`, adminA.cookie);
    assert.equal(forA.status, 200);
    assert.deepEqual(forA.body.attempts.map((a) => a.learner.email), [studentA.user.email]);
    assert.equal((await call("GET", `/api/quizzes/${quiz.id}/results`, superAdmin.cookie)).body.attempts.length, 2);
    assert.equal((await call("GET", `/api/quizzes/${quiz.id}/results`, studentA.cookie)).status, 403);

    assert.equal((await call("GET", `/api/quiz-attempts/${attemptA.id}`, adminA.cookie)).status, 200);
    assert.equal((await call("GET", `/api/quiz-attempts/${attemptB.id}`, adminA.cookie)).status, 404);
    assert.equal((await call("GET", `/api/quiz-attempts/${attemptB.id}`, superAdmin.cookie)).status, 200);
  });

  it("results stay intact after the quiz is unpublished", async () => {
    const { quiz, questions } = await publishedQuiz(adminA, moduleA, { marks: [4] });
    const attempt = (await start(studentA, quiz.id)).body.attempt;
    await answer(studentA, attempt.id, questions[0].id, questions[0].correctOptionId);
    await submit(studentA, attempt.id);
    await call("PATCH", `/api/quizzes/${quiz.id}/status`, adminA.cookie, { status: "draft" });
    const result = await call("GET", `/api/quiz-attempts/${attempt.id}`, studentA.cookie);
    assert.equal(result.status, 200);
    assert.equal(result.body.attempt.scoreObtained, 4);
    assert.equal(result.body.attempt.questions[0].correctOptionId, questions[0].correctOptionId);
  });
});
