import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Simulation from "../../src/modules/simulations/simulation.model.js";
import SimulationRun from "../../src/modules/simulations/simulationRun.model.js";
import { runAccessFilter } from "../../src/modules/simulations/simulation.access.js";
import { toManagerScenario, toRunInProgress, toRunResult } from "../../src/modules/simulations/simulation.serializer.js";
import { fireScenario } from "../helpers/simulationFixtures.js";

const oid = () => new mongoose.Types.ObjectId();
const invalidPaths = async (doc) => {
  try {
    await doc.validate();
    return [];
  } catch (error) {
    return Object.keys(error.errors).sort();
  }
};

describe("Simulation ownership (model level)", () => {
  const base = { title: "Fire drill", learningModule: oid(), createdBy: oid(), updatedBy: oid() };

  it("pairs scope and institution like learning modules and quizzes do", async () => {
    assert.deepEqual(await invalidPaths(new Simulation({ ...base, scope: "global" })), []);
    assert.deepEqual(await invalidPaths(new Simulation({ ...base, scope: "global", institution: oid() })), ["institution"]);
    assert.deepEqual(await invalidPaths(new Simulation({ ...base, scope: "institution" })), ["institution"]);
    assert.deepEqual(await invalidPaths(new Simulation({ ...base, scope: "institution", institution: oid() })), []);
  });

  it("starts as a draft with a default run limit and no scenes", async () => {
    const simulation = new Simulation({ ...base, scope: "global" });
    await simulation.validate();
    assert.equal(simulation.status, "draft");
    assert.equal(simulation.maxRuns, 3);
    assert.deepEqual([simulation.sceneCount, simulation.scenes.length, simulation.startScene], [0, 0, undefined]);
  });

  it("keeps scene shapes valid: ratings, whole points, ending fields, unique keys", async () => {
    const withScenes = (scenes) => new Simulation({ ...base, scope: "global", scenes });
    const [start, , , safeEnd] = fireScenario().scenes;

    assert.deepEqual(await invalidPaths(withScenes([start, safeEnd])), []);
    assert.ok((await invalidPaths(withScenes([start, start]))).includes("scenes"));

    const badChoice = structuredClone(start);
    badChoice.choices[0].safetyRating = "great";
    badChoice.choices[1].points = 1.5;
    assert.equal((await invalidPaths(withScenes([badChoice]))).length, 2);

    const noDebrief = structuredClone(safeEnd);
    delete noDebrief.debrief;
    assert.ok((await invalidPaths(withScenes([noDebrief]))).some((p) => p.endsWith("debrief")));

    const decisionWithOutcome = structuredClone(start);
    decisionWithOutcome.outcome = "safe";
    assert.ok((await invalidPaths(withScenes([decisionWithOutcome]))).some((p) => p.endsWith("outcome")));
  });
});

describe("what a run shows", () => {
  const simulation = new Simulation({ title: "Fire drill", learningModule: oid(), scope: "global", createdBy: oid(), updatedBy: oid(), ...fireScenario() });
  const scenes = simulation.toObject().scenes;
  const pick = (key, index) => scenes.find((s) => s.key === key).choices[index];
  const makeRun = (overrides) =>
    new SimulationRun({
      simulation: simulation._id,
      user: oid(),
      runNumber: 1,
      startScene: "start",
      currentScene: "start",
      scenes,
      maxPoints: 20,
      startedAt: new Date(),
      ...overrides,
    });

  it("in progress: only the current scene and past steps, nothing hidden", () => {
    const run = makeRun({
      currentScene: "stairs",
      revision: 1,
      pointsEarned: 10,
      steps: [{ scene: "start", choice: pick("start", 0)._id, points: 10, at: new Date() }],
    });
    const view = toRunInProgress(run);
    assert.equal(view.currentScene.title, "The stairwell");
    assert.deepEqual(view.currentScene.choices.map((c) => Object.keys(c).sort()), [["id", "text"], ["id", "text"]]);
    assert.equal(view.steps.length, 1);
    assert.equal(view.steps[0].choiceText, "Crawl low and head for the stairs");
    assert.match(view.steps[0].feedback, /Smoke rises/);

    const raw = JSON.stringify(view);
    for (const hidden of ["The lift stops", "Everyone is safe", "Trapped", "debrief", "safetyRating", "nextScene", "points", "outcome"]) {
      assert.ok(!raw.includes(hidden), `leaked: ${hidden}`);
    }
  });

  it("finished: the ending, outcome, points and the rating of each choice", () => {
    const run = makeRun({
      currentScene: "safe-end",
      status: "completed",
      outcome: "safe",
      revision: 2,
      pointsEarned: 20,
      completedAt: new Date(),
      steps: [
        { scene: "start", choice: pick("start", 0)._id, points: 10, at: new Date() },
        { scene: "stairs", choice: pick("stairs", 0)._id, points: 10, at: new Date() },
      ],
    });
    const view = toRunResult(run);
    assert.deepEqual([view.outcome, view.pointsEarned, view.maxPoints], ["safe", 20, 20]);
    assert.equal(view.ending.title, "Everyone is safe");
    assert.match(view.ending.debrief, /safest path/);
    assert.deepEqual(view.steps.map((s) => [s.safetyRating, s.points]), [["safe", 10], ["safe", 10]]);
  });

  it("the manager view shows the whole scenario with ratings and links", () => {
    const view = toManagerScenario(simulation);
    assert.equal(view.startScene, "start");
    assert.equal(view.scenes.length, 6);
    assert.deepEqual(Object.keys(view.scenes[0].choices[0]).sort(), ["feedback", "id", "nextScene", "points", "safetyRating", "text"]);
    assert.equal(view.scenes[3].outcome, "safe");
  });
});

describe("run access filter", () => {
  it("learners see their own runs, institution admins their institution's, super admins all", () => {
    const user = { _id: oid(), role: "student", institution: oid() };
    assert.deepEqual(runAccessFilter(user), { user: user._id });
    assert.deepEqual(runAccessFilter({ ...user, role: "teacher" }), { user: user._id });
    assert.deepEqual(runAccessFilter({ ...user, role: "institution_admin" }), { institution: user.institution });
    assert.deepEqual(runAccessFilter({ ...user, role: "super_admin" }), {});
  });
});
