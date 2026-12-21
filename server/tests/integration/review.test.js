import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import createApp from "../../src/app.js";
import ContentRevision from "../../src/modules/review/contentRevision.model.js";
import ReviewComment from "../../src/modules/review/reviewComment.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestInstitution, createTestUser } from "../helpers/fixtures.js";
import { startTestServer } from "../helpers/http.js";
import { fireScenario } from "../helpers/simulationFixtures.js";

let api;
let n = 0;
let schoolA, schoolB, superAdmin, superAdmin2, adminA, adminA2, adminB, teacherA, studentA;

const call = (method, path, cookie, body) => api.request(method, path, { cookie, body });

const createDraftModule = async (as, extra = {}) => {
  n += 1;
  const res = await call("POST", "/api/modules", as.cookie, {
    title: `Review Module ${n}`,
    description: "Practical school preparedness module.",
    category: "earthquake",
    difficulty: "beginner",
    estimatedDuration: 20,
    sourceReferences: [
      { title: "NDMA School Safety", organization: "NDMA", url: "https://ndma.gov.in/", year: 2016 },
    ],
    ...extra,
  });
  assert.equal(res.status, 201, res.text);
  const mod = res.body.module;
  const lesson = await call("POST", `/api/modules/${mod.id}/lessons`, as.cookie, {
    title: "Drop Cover Hold",
    contentType: "text",
    content: "Drop, cover under a desk, and hold on.",
    estimatedDuration: 10,
  });
  assert.equal(lesson.status, 201, lesson.text);
  return (await call("GET", `/api/modules/${mod.id}`, as.cookie)).body.module;
};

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
  adminA2 = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: schoolA._id });
  adminB = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: schoolB._id });
  teacherA = await createTestUser(ROLES.TEACHER, { institution: schoolA._id });
  studentA = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
});

describe("review workflow lifecycle & security", () => {
  it("allows multiple non-starter modules with null starterKey (partial unique index)", async () => {
    const m1 = await createDraftModule(adminA);
    const m2 = await createDraftModule(adminA);
    assert.notEqual(m1.id, m2.id);
    assert.equal(m1.isStarter, false);
    assert.equal(m2.isStarter, false);
  });

  it("blocks direct publishing via PATCH /status", async () => {
    const mod = await createDraftModule(adminA);
    const res = await call("PATCH", `/api/modules/${mod.id}/status`, adminA.cookie, { status: "published" });
    assert.equal(res.status, 409);
  });

  it("runs draft -> in_review -> changes_requested -> in_review -> published with snapshots", async () => {
    const mod = await createDraftModule(adminA);

    // Submit for review
    const sub1 = await call("POST", `/api/modules/${mod.id}/review/submit`, adminA.cookie, {
      comment: "Ready for peer review",
    });
    assert.equal(sub1.status, 200, sub1.text);
    assert.equal(sub1.body.module.status, "in_review");

    // Locked while in_review
    assert.equal(
      (await call("PATCH", `/api/modules/${mod.id}`, adminA.cookie, { title: "Locked edit" })).status,
      409
    );
    assert.equal(
      (
        await call("POST", `/api/modules/${mod.id}/lessons`, adminA.cookie, {
          title: "Extra lesson",
          contentType: "text",
          content: "Cannot add while in review.",
          estimatedDuration: 5,
        })
      ).status,
      409
    );

    // Self-approval forbidden
    assert.equal(
      (await call("POST", `/api/modules/${mod.id}/review/approve`, adminA.cookie, {})).status,
      403
    );

    // Stale version approval forbidden
    assert.equal(
      (
        await call("POST", `/api/modules/${mod.id}/review/approve`, adminA2.cookie, {
          expectedVersion: mod.version + 99,
        })
      ).status,
      409
    );

    // Request changes requires comment
    assert.equal(
      (await call("POST", `/api/modules/${mod.id}/review/request-changes`, adminA2.cookie, { comment: "no" })).status,
      400
    );
    const reqChanges = await call("POST", `/api/modules/${mod.id}/review/request-changes`, adminA2.cookie, {
      comment: "Please add evacuation assembly point details.",
      expectedVersion: mod.version,
    });
    assert.equal(reqChanges.status, 200, reqChanges.text);
    assert.equal(reqChanges.body.module.status, "draft");

    // Author edits and resubmits
    const edited = await call("PATCH", `/api/modules/${mod.id}`, adminA.cookie, {
      description: "Practical school preparedness module with assembly point guidance.",
    });
    assert.equal(edited.status, 200, edited.text);
    const newVersion = edited.body.module.version;
    assert.ok(newVersion > mod.version);

    const sub2 = await call("POST", `/api/modules/${mod.id}/review/submit`, adminA.cookie, {});
    assert.equal(sub2.status, 200);

    // Distinct same-institution admin approves
    const approved = await call("POST", `/api/modules/${mod.id}/review/approve`, adminA2.cookie, {
      expectedVersion: newVersion,
      comment: "Verified and approved.",
    });
    assert.equal(approved.status, 200, approved.text);
    assert.equal(approved.body.module.status, "published");

    // Learner can now see it with source references
    const learnerView = await call("GET", `/api/modules/${mod.id}`, studentA.cookie);
    assert.equal(learnerView.status, 200);
    assert.equal(learnerView.body.module.sourceReferences.length, 1);

    // Editing published content demotes to draft and hides from learners
    const editPub = await call("PATCH", `/api/modules/${mod.id}`, adminA.cookie, {
      title: "Updated Published Title",
    });
    assert.equal(editPub.status, 200);
    assert.equal(editPub.body.module.status, "draft");
    assert.equal((await call("GET", `/api/modules/${mod.id}`, studentA.cookie)).status, 404);

    // Full history & snapshots preserved
    const history = await call("GET", `/api/modules/${mod.id}/review`, adminA.cookie);
    assert.equal(history.status, 200);
    assert.ok(history.body.review.revisions.length >= 2);
    assert.ok(history.body.review.revisions[0].snapshot.lessons.length === 1);
    assert.ok(history.body.review.comments.some((c) => c.action === "changes_requested"));
    assert.ok(history.body.review.comments.some((c) => c.action === "approved"));
    assert.ok(history.body.review.comments.some((c) => c.action === "unpublished"));
  });

  it("enforces institution isolation, global review restrictions, and teacher/student denials", async () => {
    const globalMod = await createDraftModule(superAdmin, { scope: "global" });
    await call("POST", `/api/modules/${globalMod.id}/review/submit`, superAdmin.cookie, {});

    // Inst admin cannot see or approve global in_review content (404 hides existence)
    assert.equal(
      (await call("POST", `/api/modules/${globalMod.id}/review/approve`, adminA.cookie, {})).status,
      404
    );
    const adminAQueue = await call("GET", "/api/reviews/queue", adminA.cookie);
    assert.equal(adminAQueue.status, 200);
    assert.equal(adminAQueue.body.items.some((i) => i.id === globalMod.id), false);

    // Super admin 2 sees it and can approve
    const superQueue = await call("GET", "/api/reviews/queue", superAdmin2.cookie);
    assert.equal(superQueue.status, 200);
    assert.equal(superQueue.body.items.some((i) => i.id === globalMod.id && i.canApprove), true);

    const approveGlobal = await call("POST", `/api/modules/${globalMod.id}/review/approve`, superAdmin2.cookie, {});
    assert.equal(approveGlobal.status, 200);

    // Once published, inst admin can see it but is explicitly forbidden from review actions (403)
    assert.equal(
      (await call("POST", `/api/modules/${globalMod.id}/review/approve`, adminA.cookie, {})).status,
      403
    );

    // Institution isolation
    const instAMod = await createDraftModule(adminA);
    await call("POST", `/api/modules/${instAMod.id}/review/submit`, adminA.cookie, {});
    assert.equal(
      (await call("POST", `/api/modules/${instAMod.id}/review/approve`, adminB.cookie, {})).status,
      404
    );
    assert.equal((await call("GET", `/api/modules/${instAMod.id}/review`, adminB.cookie)).status, 404);

    // Teachers & students denied from review queue & actions
    for (const user of [teacherA, studentA]) {
      assert.equal((await call("GET", "/api/reviews/queue", user.cookie)).status, 403);
      assert.equal((await call("GET", `/api/modules/${instAMod.id}/review`, user.cookie)).status, 404);
      assert.equal((await call("POST", `/api/modules/${instAMod.id}/review/approve`, user.cookie, {})).status, 404);
    }

    // Comment & revision records have no edit/delete API endpoints
    const commentRes = await call("POST", `/api/modules/${globalMod.id}/review/comments`, superAdmin2.cookie, {
      body: "Checking NDMA citations.",
    });
    assert.equal(commentRes.status, 201);
    const cid = commentRes.body.comment._id ?? commentRes.body.comment.id;
    assert.equal(
      (await call("DELETE", `/api/modules/${globalMod.id}/review/comments/${cid}`, superAdmin2.cookie)).status,
      404
    );
    assert.equal(
      (await call("PATCH", `/api/modules/${globalMod.id}/review/comments/${cid}`, superAdmin2.cookie, { body: "hack" })).status,
      404
    );
    assert.ok((await ReviewComment.countDocuments({ entityId: globalMod.id })) >= 2);
    assert.ok((await ContentRevision.countDocuments({ entityId: globalMod.id })) >= 1);
  });

  it("supports review workflow and snapshots for quizzes and simulations", async () => {
    const mod = await createDraftModule(superAdmin, { scope: "global" });
    await call("POST", `/api/modules/${mod.id}/review/submit`, superAdmin.cookie, {});
    await call("POST", `/api/modules/${mod.id}/review/approve`, superAdmin2.cookie, {});

    // Quiz
    const quizRes = await call("POST", "/api/quizzes", superAdmin.cookie, {
      learningModule: mod.id,
      title: "Earthquake Review Quiz",
    });
    assert.equal(quizRes.status, 201, quizRes.text);
    const quizId = quizRes.body.quiz.id;
    await call("POST", `/api/quizzes/${quizId}/questions`, superAdmin.cookie, {
      text: "What should you do during shaking?",
      options: ["Drop Cover Hold", "Use lift", "Stand by glass", "Run outside blindly"],
      correctOptionIndex: 0,
      explanation: "NDMA recommends Drop, Cover, and Hold On.",
    });
    assert.equal((await call("PATCH", `/api/quizzes/${quizId}/status`, superAdmin.cookie, { status: "published" })).status, 409);
    assert.equal((await call("POST", `/api/quizzes/${quizId}/review/submit`, superAdmin.cookie, {})).status, 200);
    assert.equal((await call("POST", `/api/quizzes/${quizId}/review/approve`, superAdmin.cookie, {})).status, 403);
    assert.equal((await call("POST", `/api/quizzes/${quizId}/review/approve`, superAdmin2.cookie, {})).status, 200);

    const quizHist = await call("GET", `/api/quizzes/${quizId}/review`, superAdmin.cookie);
    assert.equal(quizHist.status, 200);
    assert.equal(quizHist.body.review.revisions[0].snapshot.questions.length, 1);

    // Simulation
    const simRes = await call("POST", "/api/simulations", superAdmin.cookie, {
      learningModule: mod.id,
      title: "Earthquake Review Sim",
    });
    assert.equal(simRes.status, 201, simRes.text);
    const simId = simRes.body.simulation.id;
    await call("PUT", `/api/simulations/${simId}/scenes`, superAdmin.cookie, fireScenario());
    assert.equal((await call("PATCH", `/api/simulations/${simId}/status`, superAdmin.cookie, { status: "published" })).status, 409);
    assert.equal((await call("POST", `/api/simulations/${simId}/review/submit`, superAdmin.cookie, {})).status, 200);
    assert.equal((await call("POST", `/api/simulations/${simId}/review/approve`, superAdmin.cookie, {})).status, 403);
    assert.equal((await call("POST", `/api/simulations/${simId}/review/approve`, superAdmin2.cookie, {})).status, 200);

    const simHist = await call("GET", `/api/simulations/${simId}/review`, superAdmin.cookie);
    assert.equal(simHist.status, 200);
    const simSnap = simHist.body.review.revisions[0].snapshot;
    assert.ok(Array.isArray(simSnap.scenes) && simSnap.scenes.length >= 2);
    const decisionScenes = simSnap.scenes.filter((s) => s.type === "decision");
    const endingScenes = simSnap.scenes.filter((s) => s.type === "ending");
    assert.ok(decisionScenes.length >= 1, "snapshot should preserve decision scenes");
    assert.ok(endingScenes.length >= 1, "snapshot should preserve ending scenes");
    for (const scene of decisionScenes) {
      assert.ok(Array.isArray(scene.choices) && scene.choices.length >= 1, "decision scene should preserve nested choices");
      for (const choice of scene.choices) {
        assert.ok(choice.text && choice.nextScene, "choice should preserve text and nextScene");
      }
    }
    for (const ending of endingScenes) {
      assert.ok(ending.outcome && ending.title, "ending scene should preserve outcome and title");
    }
  });
});