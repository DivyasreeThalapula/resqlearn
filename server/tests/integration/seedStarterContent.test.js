import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { seedStarterContent } from "../../scripts/seedStarterContent.js";
import LearningModule from "../../src/modules/learning/learningModule.model.js";
import Lesson from "../../src/modules/learning/lesson.model.js";
import Quiz from "../../src/modules/quizzes/quiz.model.js";
import QuizQuestion from "../../src/modules/quizzes/quizQuestion.model.js";
import ContentRevision from "../../src/modules/review/contentRevision.model.js";
import ReviewComment from "../../src/modules/review/reviewComment.model.js";
import Simulation from "../../src/modules/simulations/simulation.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestUser } from "../helpers/fixtures.js";

const silentLogger = { log: () => {}, warn: () => {}, error: () => {} };

before(async () => {
  await startTestDb();
});
after(async () => {
  await stopTestDb();
});
beforeEach(async () => {
  await clearTestDb();
});

describe("seedStarterContent", () => {
  it("seeds all 5 hazards as published with two distinct super_admins and is idempotent on rerun", async () => {
    const author = await createTestUser(ROLES.SUPER_ADMIN, { email: "author@resqlearn.test" });
    const reviewer = await createTestUser(ROLES.SUPER_ADMIN, { email: "reviewer@resqlearn.test" });

    const first = await seedStarterContent({
      authorEmail: author.user.email,
      reviewerEmail: reviewer.user.email,
      logger: silentLogger,
    });
    assert.equal(first.created, 15);
    assert.equal(first.skipped, 0);
    assert.equal(first.failed, 0);
    assert.equal(first.status, "published");

    assert.equal(await LearningModule.countDocuments({ isStarter: true, status: "published" }), 5);
    assert.equal(await Quiz.countDocuments({ isStarter: true, status: "published" }), 5);
    assert.equal(await Simulation.countDocuments({ isStarter: true, status: "published" }), 5);
    assert.ok((await Lesson.countDocuments()) >= 10);
    assert.equal(await QuizQuestion.countDocuments(), 25);
    assert.ok((await ContentRevision.countDocuments()) >= 15);
    assert.ok((await ReviewComment.countDocuments({ action: "approved" })) === 15);

    // Every starter quiz has at least 5 meaningful questions
    const quizzes = await Quiz.find({ isStarter: true }).lean();
    for (const quiz of quizzes) {
      const qCount = await QuizQuestion.countDocuments({ quiz: quiz._id });
      assert.ok(qCount >= 5, `Expected >= 5 questions for ${quiz.starterKey}, got ${qCount}`);
    }

    // Every starter simulation has valid transitions, no dead ends, and reachable endings
    const sims = await Simulation.find({ isStarter: true }).lean();
    for (const sim of sims) {
      const sceneMap = new Map(sim.scenes.map((s) => [s.key, s]));
      assert.ok(sceneMap.has(sim.startScene), `${sim.starterKey} missing startScene`);
      const visited = new Set();
      const stack = [sim.startScene];
      let endingCount = 0;
      while (stack.length > 0) {
        const key = stack.pop();
        if (visited.has(key)) continue;
        visited.add(key);
        const scene = sceneMap.get(key);
        assert.ok(scene, `${sim.starterKey} references unknown scene ${key}`);
        if (scene.type === "ending") {
          endingCount += 1;
        } else {
          assert.ok(scene.choices.length > 0, `${sim.starterKey} scene ${key} is a dead end`);
          for (const choice of scene.choices) {
            assert.ok(sceneMap.has(choice.nextScene), `${sim.starterKey} choice points to missing ${choice.nextScene}`);
            assert.ok(choice.feedback && choice.feedback.trim().length > 0);
            stack.push(choice.nextScene);
          }
        }
      }
      assert.equal(visited.size, sim.scenes.length, `${sim.starterKey} has unreachable scenes`);
      assert.ok(endingCount >= 1, `${sim.starterKey} has no reachable endings`);
    }

    // Every starter module has authoritative source references
    const mods = await LearningModule.find({ isStarter: true }).lean();
    for (const mod of mods) {
      assert.ok(mod.sourceReferences.length >= 1);
      assert.ok(mod.starterKey.startsWith("starter:"));
      assert.equal(String(mod.review.submittedBy), String(author.user._id));
      assert.equal(String(mod.review.reviewedBy), String(reviewer.user._id));
    }

    // Modify one starter module and verify second execution preserves it and creates no duplicates
    await LearningModule.updateOne(
      { starterKey: "starter:earthquake:module" },
      { $set: { title: "Custom Modified Earthquake Title" } }
    );

    const second = await seedStarterContent({
      authorEmail: author.user.email,
      reviewerEmail: reviewer.user.email,
      logger: silentLogger,
    });
    assert.equal(second.created, 0);
    assert.equal(second.skipped, 15);
    assert.equal(second.failed, 0);

    const modified = await LearningModule.findOne({ starterKey: "starter:earthquake:module" }).lean();
    assert.equal(modified.title, "Custom Modified Earthquake Title");
  });

  it("leaves content in_review when only one super_admin exists", async () => {
    await createTestUser(ROLES.SUPER_ADMIN, { email: "solo@resqlearn.test" });

    const res = await seedStarterContent({ logger: silentLogger });
    assert.equal(res.created, 15);
    assert.equal(res.status, "in_review");
    assert.equal(await LearningModule.countDocuments({ status: "in_review" }), 5);
    assert.equal(await LearningModule.countDocuments({ status: "published" }), 0);
  });

  it("fails safely when no super_admin exists or author equals reviewer", async () => {
    await assert.rejects(() => seedStarterContent({ logger: silentLogger }), /No active super_admin/i);

    await createTestUser(ROLES.SUPER_ADMIN, { email: "same@resqlearn.test" });
    await assert.rejects(
      () =>
        seedStarterContent({
          authorEmail: "same@resqlearn.test",
          reviewerEmail: "same@resqlearn.test",
          logger: silentLogger,
        }),
      /two distinct/i
    );
  });
});