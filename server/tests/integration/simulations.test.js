import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import createApp from "../../src/app.js";
import Institution from "../../src/modules/institutions/institution.model.js";
import Simulation from "../../src/modules/simulations/simulation.model.js";
import SimulationRun from "../../src/modules/simulations/simulationRun.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestInstitution, createTestUser } from "../helpers/fixtures.js";
import { startTestServer } from "../helpers/http.js";
import { fireScenario } from "../helpers/simulationFixtures.js";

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

const createSimulation = async (as, moduleId, extra = {}) => {
  n += 1;
  const res = await call("POST", "/api/simulations", as.cookie, { learningModule: moduleId, title: `Simulation ${n}`, ...extra });
  assert.equal(res.status, 201, res.text);
  return res.body.simulation;
};
const saveScenario = (as, simId, scenario = fireScenario()) => call("PUT", `/api/simulations/${simId}/scenes`, as.cookie, scenario);
const setStatus = async (as, simId, status) => {
  if (status === "published") {
    const reviewer = as === superAdmin ? superAdmin2 : superAdmin;
    const sub = await call("POST", `/api/simulations/${simId}/review/submit`, as.cookie, {});
    if (sub.status !== 200) return sub;
    return call("POST", `/api/simulations/${simId}/review/approve`, reviewer.cookie, {});
  }
  return call("PATCH", `/api/simulations/${simId}/status`, as.cookie, { status });
};
/** A published simulation with the example scenario. */
const publishedSimulation = async (as, moduleId, settings = {}, scenario = fireScenario()) => {
  const simulation = await createSimulation(as, moduleId, settings);
  assert.equal((await saveScenario(as, simulation.id, scenario)).status, 200);
  assert.equal((await setStatus(as, simulation.id, "published")).status, 200, "publish");
  return simulation;
};
const scenarioOf = async (as, simId) => (await call("GET", `/api/simulations/${simId}/scenes`, as.cookie)).body.scenario;

const startRun = (as, simId) => call("POST", `/api/simulations/${simId}/runs`, as.cookie);
const choose = (as, runId, choiceId, revision) => call("POST", `/api/simulation-runs/${runId}/choices`, as.cookie, { choiceId, revision });
const getRun = (as, runId) => call("GET", `/api/simulation-runs/${runId}`, as.cookie);
/** The choice in a run's current scene whose text contains `part`. */
const pick = (run, part) => run.currentScene.choices.find((c) => c.text.includes(part)).id;
/** Takes the choices (by text) one after another and returns the last response. */
const play = async (as, run, ...parts) => {
  let res = { body: { run } };
  for (const part of parts) {
    res = await choose(as, res.body.run.id, pick(res.body.run, part), res.body.run.revision);
    assert.equal(res.status, 200, res.text);
  }
  return res;
};
const SAFE_PATH = ["Crawl low", "Go down"]; // 20 points, safe
const UNSAFE_PATH = ["Take the lift", "Force the doors"]; // 0 points, unsafe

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

describe("creating simulations", () => {
  it("super admin: a simulation in a global module is global", async () => {
    const simulation = await createSimulation(superAdmin, globalModule, { maxRuns: 2 });
    assert.deepEqual(
      [simulation.scope, simulation.institution, simulation.status, simulation.sceneCount, simulation.maxRuns],
      ["global", null, "draft", 0, 2]
    );
  });

  it("super admin: a simulation in an institution module belongs to that institution", async () => {
    const simulation = await createSimulation(superAdmin, moduleB);
    assert.equal(simulation.scope, "institution");
    assert.equal(simulation.institution, String(schoolB._id));
  });

  it("institution admin: only in their own institution's modules", async () => {
    assert.equal((await createSimulation(adminA, moduleA)).institution, String(schoolA._id));
    const body = (moduleId) => ({ learningModule: moduleId, title: "Another" });
    assert.equal((await call("POST", "/api/simulations", adminA.cookie, body(globalModule))).status, 403, "global module");
    assert.equal((await call("POST", "/api/simulations", adminA.cookie, body(moduleB))).status, 404, "other institution's module");
    assert.equal((await call("POST", "/api/simulations", adminA.cookie, body(String(new mongoose.Types.ObjectId())))).status, 404);
    assert.equal(await Simulation.countDocuments(), 1);
  });

  it("ownership, status and the scenario can't be sent by the client (403)", async () => {
    const extras = [{ scope: "global" }, { institution: String(schoolB._id) }, { status: "published" }, { sceneCount: 9 }, { scenes: [] }, { startScene: "start" }];
    for (const extra of extras) {
      const res = await call("POST", "/api/simulations", superAdmin.cookie, { learningModule: moduleA, title: "Sneaky", ...extra });
      assert.equal(res.status, 403, JSON.stringify(extra));
    }
    assert.equal(await Simulation.countDocuments(), 0);
  });

  it("rejects invalid settings (400) and duplicate titles in a module (409)", async () => {
    const bad = await call("POST", "/api/simulations", adminA.cookie, { learningModule: moduleA, title: "Fire drill", maxRuns: 0 });
    assert.equal(bad.status, 400);
    assert.deepEqual(bad.body.details.map((d) => d.field), ["maxRuns"]);

    await createSimulation(adminA, moduleA, { title: "Fire Drill" });
    assert.equal((await call("POST", "/api/simulations", adminA.cookie, { learningModule: moduleA, title: " fire   DRILL" })).status, 409);
    await createSimulation(adminA, await publishedModule(adminA), { title: "Fire Drill" });
  });

  it("can't be created by teachers or students, or in a deactivated institution's module", async () => {
    for (const as of [teacherA, studentA]) {
      assert.equal((await call("POST", "/api/simulations", as.cookie, { learningModule: moduleA, title: "Nope" })).status, 403);
    }
    await Institution.updateOne({ _id: schoolB._id }, { isActive: false });
    assert.equal((await call("POST", "/api/simulations", superAdmin.cookie, { learningModule: moduleB, title: "Nope" })).status, 409);
  });
});

describe("visibility and management rights", () => {
  let globalSim, simA, draftA;
  beforeEach(async () => {
    globalSim = await publishedSimulation(superAdmin, globalModule, { title: "Global simulation" });
    simA = await publishedSimulation(adminA, moduleA, { title: "School A simulation" });
    draftA = await createSimulation(adminA, moduleA, { title: "School A draft" });
  });
  const titles = async (as) => (await call("GET", "/api/simulations?limit=50", as.cookie)).body.simulations.map((s) => s.title).sort();

  it("learners see published simulations of their own institution and global ones", async () => {
    assert.deepEqual(await titles(studentA), ["Global simulation", "School A simulation"]);
    assert.deepEqual(await titles(studentB), ["Global simulation"]);
    assert.deepEqual(await titles(publicStudent), ["Global simulation"]);
  });

  it("drafts are visible only to the managers (404 for everyone else)", async () => {
    assert.equal((await call("GET", `/api/simulations/${draftA.id}`, adminA.cookie)).status, 200);
    assert.equal((await call("GET", `/api/simulations/${draftA.id}`, superAdmin.cookie)).status, 200);
    for (const as of [studentA, teacherA, adminB, studentB]) assert.equal((await call("GET", `/api/simulations/${draftA.id}`, as.cookie)).status, 404);
  });

  it("another institution's published simulation is a 404", async () => {
    assert.equal((await call("GET", `/api/simulations/${simA.id}`, studentB.cookie)).status, 404);
    assert.equal((await call("GET", `/api/simulations/${simA.id}`, adminB.cookie)).status, 404);
  });

  it("a simulation is hidden from learners while its learning module is a draft", async () => {
    await call("PATCH", `/api/modules/${moduleA}/status`, adminA.cookie, { status: "draft" });
    assert.equal((await call("GET", `/api/simulations/${simA.id}`, studentA.cookie)).status, 404);
    assert.equal((await startRun(studentA, simA.id)).status, 404);
  });

  it("only managers may change, publish or delete; everyone else who can see it gets 403", async () => {
    for (const as of [studentA, teacherA, adminB]) {
      const expected = as === adminB ? 404 : 403;
      assert.equal((await call("PATCH", `/api/simulations/${simA.id}`, as.cookie, { title: "Hacked" })).status, expected);
      assert.equal((await setStatus(as, simA.id, "draft")).status, expected);
      assert.equal((await call("DELETE", `/api/simulations/${simA.id}`, as.cookie)).status, expected);
    }
    // global simulations are managed by super admins only
    assert.equal((await call("PATCH", `/api/simulations/${globalSim.id}`, adminA.cookie, { title: "Hacked" })).status, 403);
    assert.equal((await call("PATCH", `/api/simulations/${globalSim.id}`, superAdmin.cookie, { title: "Renamed" })).status, 200);
  });

  it("the scenario (ratings, links) is for managers only", async () => {
    assert.equal((await call("GET", `/api/simulations/${simA.id}/scenes`, adminA.cookie)).status, 200);
    for (const as of [studentA, teacherA]) assert.equal((await call("GET", `/api/simulations/${simA.id}/scenes`, as.cookie)).status, 403);
    const raw = JSON.stringify((await call("GET", `/api/simulations/${simA.id}`, studentA.cookie)).body);
    for (const leak of ["Crawl low", "safetyRating", "debrief", "nextScene"]) assert.ok(!raw.includes(leak), `leaked: ${leak}`);
  });

  it("learners see how many runs they have left", async () => {
    await play(studentA, (await startRun(studentA, simA.id)).body.run, ...SAFE_PATH);
    const mine = (await call("GET", `/api/simulations/${simA.id}`, studentA.cookie)).body.simulation.myRuns;
    assert.deepEqual([mine.used, mine.remaining, mine.inProgressRunId], [1, 2, null]);
  });
});

describe("the scenario and publishing", () => {
  let sim;
  beforeEach(async () => {
    sim = await createSimulation(adminA, moduleA);
  });
  const publishErrors = async () => {
    const res = await setStatus(adminA, sim.id, "published");
    assert.equal(res.status, 409, res.text);
    return res.body.details;
  };

  it("keeps choice IDs when the scenario is saved back as it was read", async () => {
    await saveScenario(adminA, sim.id);
    const read = await scenarioOf(adminA, sim.id);
    const ids = read.scenes.flatMap((scene) => (scene.choices ?? []).map((c) => c.id));

    const again = await saveScenario(adminA, sim.id, read);
    assert.equal(again.status, 200, again.text);
    assert.deepEqual(again.body.scenario.scenes.flatMap((scene) => (scene.choices ?? []).map((c) => c.id)), ids);
    assert.deepEqual((await scenarioOf(adminA, sim.id)).scenes.flatMap((scene) => (scene.choices ?? []).map((c) => c.id)), ids);
  });

  it("gives new choices, and IDs that aren't this simulation's, fresh IDs", async () => {
    await saveScenario(adminA, sim.id);
    const read = await scenarioOf(adminA, sim.id);
    const kept = read.scenes[0].choices[0].id;

    const other = await createSimulation(adminA, moduleA);
    await saveScenario(adminA, other.id);
    const foreign = (await scenarioOf(adminA, other.id)).scenes[0].choices[0].id;

    read.scenes[0].choices[1].id = foreign; // another simulation's choice
    delete read.scenes[1].choices[0].id; // treated as a new choice
    read.scenes[1].choices[1].id = new mongoose.Types.ObjectId().toString(); // made up
    const res = await saveScenario(adminA, sim.id, read);
    assert.equal(res.status, 200, res.text);

    const saved = res.body.scenario;
    assert.equal(saved.scenes[0].choices[0].id, kept);
    const fresh = [saved.scenes[0].choices[1].id, saved.scenes[1].choices[0].id, saved.scenes[1].choices[1].id];
    assert.ok(!fresh.includes(foreign), "never adopts another simulation's choice ID");
    assert.equal(new Set([kept, ...fresh]).size, 4);
    assert.ok(fresh.every((id) => /^[a-f\d]{24}$/.test(id)));
  });

  it("refuses the same choice ID on two choices (400)", async () => {
    await saveScenario(adminA, sim.id);
    const read = await scenarioOf(adminA, sim.id);
    read.scenes[1].choices[0].id = read.scenes[0].choices[0].id;
    assert.equal((await saveScenario(adminA, sim.id, read)).status, 400);
  });

  it("saves a scenario and returns it with choice IDs", async () => {
    const res = await saveScenario(adminA, sim.id);
    assert.equal(res.status, 200, res.text);
    assert.equal(res.body.simulation.sceneCount, 6);
    assert.equal(res.body.scenario.startScene, "start");
    assert.ok(res.body.scenario.scenes[0].choices.every((c) => /^[a-f\d]{24}$/.test(c.id)));
  });

  it("saves an unfinished draft, but won't publish it", async () => {
    const draft = { startScene: null, scenes: [{ key: "start", type: "decision", title: "First scene", text: "Something happens here." }] };
    assert.equal((await saveScenario(adminA, sim.id, draft)).status, 200);
    const details = await publishErrors();
    assert.ok(details.some((d) => d.message.includes("Choose the scene where the simulation starts")));
    assert.equal((await Simulation.findById(sim.id)).status, "draft");
  });

  it("rejects malformed scenarios (400)", async () => {
    const bad = fireScenario();
    bad.scenes[0].choices[0].safetyRating = "great";
    bad.scenes[1].choices[0].points = 2.5;
    assert.equal((await saveScenario(adminA, sim.id, bad)).status, 400);

    const five = fireScenario();
    five.scenes[0].choices.push(...Array(3).fill(five.scenes[0].choices[0]));
    assert.equal((await saveScenario(adminA, sim.id, five)).status, 400);

    assert.equal((await saveScenario(adminA, sim.id, { ...fireScenario(), startScene: "nowhere" })).status, 400);
  });

  it("refuses a scene with fewer than 2 choices, naming the scene", async () => {
    const scenario = fireScenario();
    scenario.scenes[1].choices.pop();
    await saveScenario(adminA, sim.id, scenario);
    assert.deepEqual(await publishErrors(), [{ field: "stairs", message: 'Scene "The stairwell": needs 2–4 choices (it has 1)' }]);
  });

  it("refuses a loop, naming the scene", async () => {
    const scenario = fireScenario();
    scenario.scenes[1].choices[1].nextScene = "start";
    await saveScenario(adminA, sim.id, scenario);
    const details = await publishErrors();
    assert.equal(details.length, 1);
    assert.match(details[0].message, /^Scene "The stairwell": .*leads back to "Smoke in the corridor"/);
  });

  it("refuses a scene nobody can reach, and a choice to a scene that doesn't exist", async () => {
    const orphan = fireScenario();
    orphan.scenes.push({
      key: "orphan",
      type: "decision",
      title: "Orphan room",
      text: "Nobody ever gets here.",
      choices: [
        { text: "Wait", nextScene: "safe-end", feedback: "Waiting wastes time.", safetyRating: "partial", points: 1 },
        { text: "Leave", nextScene: "safe-end", feedback: "Leaving is right.", safetyRating: "safe", points: 2 },
      ],
    });
    await saveScenario(adminA, sim.id, orphan);
    assert.deepEqual((await publishErrors()).map((d) => d.message), ['Scene "Orphan room": this scene can\'t be reached from the start']);

    const dangling = fireScenario();
    dangling.scenes[0].choices[1].nextScene = "nowhere";
    await saveScenario(adminA, sim.id, dangling);
    const messages = (await publishErrors()).map((d) => d.message);
    assert.ok(messages.includes('Scene "Smoke in the corridor": the choice "Take the lift" leads to a scene that doesn\'t exist'));
  });

  it("refuses a path with no ending: a simulation without any ending, and an empty one", async () => {
    const noEnding = { startScene: "start", scenes: fireScenario().scenes.filter((s) => s.type === "decision") };
    await saveScenario(adminA, sim.id, noEnding);
    assert.ok((await publishErrors()).some((d) => d.message === "Add at least one ending"));

    await saveScenario(adminA, sim.id, { startScene: null, scenes: [] });
    assert.deepEqual((await publishErrors()).map((d) => d.message), ["Add at least one scene before publishing"]);
  });

  it("publishes a valid scenario; the scenario is then locked until it is moved back to draft", async () => {
    await saveScenario(adminA, sim.id);
    const published = await setStatus(adminA, sim.id, "published");
    assert.equal(published.status, 200);
    assert.equal(published.body.simulation.status, "published");
    assert.ok(published.body.simulation.publishedAt);

    assert.equal((await saveScenario(adminA, sim.id)).status, 409);
    assert.equal((await setStatus(adminA, sim.id, "draft")).status, 200);
    assert.equal((await saveScenario(adminA, sim.id)).status, 200);
  });

  it("the scenario can only be saved by the simulation's managers", async () => {
    // `sim` is a draft, so other people can't even see it (404); a visible one answers 403.
    for (const as of [studentA, teacherA, adminB]) assert.equal((await saveScenario(as, sim.id)).status, 404);
    await saveScenario(adminA, sim.id);
    await setStatus(adminA, sim.id, "published");
    await setStatus(adminA, sim.id, "draft");
    await setStatus(adminA, sim.id, "published");
    for (const as of [studentA, teacherA]) assert.equal((await saveScenario(as, sim.id)).status, 403);
    assert.equal((await saveScenario(adminB, sim.id)).status, 404);
  });
});

describe("running a simulation", () => {
  let sim;
  beforeEach(async () => {
    sim = await publishedSimulation(adminA, moduleA, { maxRuns: 2 });
  });

  it("starts a run on the first scene; only learners can run", async () => {
    const res = await startRun(studentA, sim.id);
    assert.equal(res.status, 201, res.text);
    const run = res.body.run;
    assert.deepEqual([run.status, run.runNumber, run.revision, run.stepCount], ["in_progress", 1, 0, 0]);
    assert.equal(run.currentScene.title, "Smoke in the corridor");
    assert.equal(run.currentScene.choices.length, 2);
    assert.deepEqual(run.steps, []);
    for (const as of [adminA, superAdmin]) assert.equal((await startRun(as, sim.id)).status, 403);
  });

  it("a learner has one unfinished run: starting again continues it", async () => {
    const first = await startRun(studentA, sim.id);
    const again = await startRun(studentA, sim.id);
    assert.equal(again.status, 200);
    assert.equal(again.body.run.id, first.body.run.id);
    assert.equal(await SimulationRun.countDocuments(), 1);

    const [x, y] = await Promise.all([startRun(studentA2, sim.id), startRun(studentA2, sim.id)]);
    assert.equal(x.body.run.id, y.body.run.id, "two clicks at once");
    assert.equal(await SimulationRun.countDocuments({ user: studentA2.user._id }), 1);
  });

  it("enforces the run limit", async () => {
    for (const path of [SAFE_PATH, UNSAFE_PATH]) await play(studentA, (await startRun(studentA, sim.id)).body.run, ...path);
    const third = await startRun(studentA, sim.id);
    assert.equal(third.status, 409);
    assert.match(third.body.message, /used all 2 runs/);
    assert.equal((await startRun(studentA2, sim.id)).status, 201, "other learners have their own limit");
  });

  it("shows only the current scene and past steps: nothing else leaks", async () => {
    const started = await startRun(studentA, sim.id);
    const afterFirst = await play(studentA, started.body.run, "Crawl low");
    const raw = JSON.stringify(afterFirst.body.run);
    assert.equal(afterFirst.body.run.currentScene.title, "The stairwell");
    assert.equal(afterFirst.body.run.steps.length, 1);
    assert.match(afterFirst.body.run.steps[0].feedback, /Smoke rises/);
    for (const hidden of ["The lift stops", "Everyone is safe", "A close call", "Trapped", "debrief", "safetyRating", "nextScene", "points", "outcome"]) {
      assert.ok(!raw.includes(hidden), `leaked: ${hidden}`);
    }
    // the same view when fetched again, and in the start response
    assert.equal(JSON.stringify((await getRun(studentA, afterFirst.body.run.id)).body.run), raw);
    assert.ok(!JSON.stringify(started.body).includes("safetyRating"));
  });

  it("finishing: ending, outcome, points and how each choice was rated", async () => {
    const safe = await play(studentA, (await startRun(studentA, sim.id)).body.run, ...SAFE_PATH);
    const result = safe.body.run;
    assert.deepEqual([result.status, result.outcome, result.pointsEarned, result.maxPoints], ["completed", "safe", 20, 20]);
    assert.equal(result.ending.title, "Everyone is safe");
    assert.match(result.ending.debrief, /safest path/);
    assert.deepEqual(result.steps.map((s) => [s.safetyRating, s.points]), [["safe", 10], ["safe", 10]]);
    assert.ok(result.completedAt);
    assert.equal(safe.body.message, "Simulation finished");

    const unsafe = await play(studentA, (await startRun(studentA, sim.id)).body.run, ...UNSAFE_PATH);
    assert.deepEqual([unsafe.body.run.outcome, unsafe.body.run.pointsEarned], ["unsafe", 0]);
    // fetching later shows the same result
    assert.equal((await getRun(studentA, result.id)).body.run.outcome, "safe");
  });

  it("a partial path scores partial", async () => {
    const res = await play(studentA, (await startRun(studentA, sim.id)).body.run, "Crawl low", "Go back for your bag");
    assert.deepEqual([res.body.run.outcome, res.body.run.pointsEarned], ["partial", 14]);
  });
});

describe("choosing: every step is decided on the server", () => {
  let sim, scenario, run;
  beforeEach(async () => {
    sim = await publishedSimulation(adminA, moduleA);
    scenario = await scenarioOf(adminA, sim.id);
    run = (await startRun(studentA, sim.id)).body.run;
  });
  const liftChoiceId = () => scenario.scenes.find((s) => s.key === "lift").choices[0].id;
  const runInDb = () => SimulationRun.findById(run.id);

  it("rejects a choice from another scene (400) and changes nothing", async () => {
    const res = await choose(studentA, run.id, liftChoiceId(), run.revision);
    assert.equal(res.status, 400);
    assert.match(res.body.message, /doesn't belong to the current scene/);
    const stored = await runInDb();
    assert.deepEqual([stored.revision, stored.steps.length, stored.currentScene], [0, 0, "start"]);
  });

  it("rejects made-up and malformed choice IDs", async () => {
    assert.equal((await choose(studentA, run.id, String(new mongoose.Types.ObjectId()), run.revision)).status, 400);
    assert.equal((await choose(studentA, run.id, "not-an-id", run.revision)).status, 400);
  });

  it("accepts only a choice ID and a revision: never points, ratings or the next scene", async () => {
    const choiceId = pick(run, "Crawl low");
    for (const extra of [{ points: 100 }, { safetyRating: "safe" }, { nextScene: "safe-end" }, { outcome: "safe" }]) {
      const res = await call("POST", `/api/simulation-runs/${run.id}/choices`, studentA.cookie, { choiceId, revision: 0, ...extra });
      assert.equal(res.status, 400, JSON.stringify(extra));
    }
    assert.equal((await call("POST", `/api/simulation-runs/${run.id}/choices`, studentA.cookie, { choiceId })).status, 400, "revision is required");
    assert.equal((await runInDb()).steps.length, 0);
  });

  it("rejects a double submission: the same step can't be applied twice", async () => {
    const choiceId = pick(run, "Crawl low");
    assert.equal((await choose(studentA, run.id, choiceId, 0)).status, 200);
    const again = await choose(studentA, run.id, choiceId, 0);
    assert.equal(again.status, 409);
    const stored = await runInDb();
    assert.deepEqual([stored.revision, stored.steps.length, stored.pointsEarned], [1, 1, 10]);
  });

  it("two identical requests at the same moment: exactly one is applied", async () => {
    const choiceId = pick(run, "Crawl low");
    const results = await Promise.all([choose(studentA, run.id, choiceId, 0), choose(studentA, run.id, choiceId, 0)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    const stored = await runInDb();
    assert.deepEqual([stored.revision, stored.steps.length, stored.pointsEarned], [1, 1, 10]);
  });

  it("rejects a stale or invented revision (409)", async () => {
    const choiceId = pick(run, "Crawl low");
    assert.equal((await choose(studentA, run.id, choiceId, 5)).status, 409);
    const next = (await choose(studentA, run.id, choiceId, 0)).body.run;
    assert.equal((await choose(studentA, run.id, pick(next, "Go down"), 0)).status, 409, "old revision");
    assert.equal((await choose(studentA, run.id, pick(next, "Go down"), next.revision)).status, 200);
  });

  it("rejects steps after the end (409), even with an old choice ID", async () => {
    const oldChoice = pick(run, "Crawl low");
    const finished = (await play(studentA, run, ...SAFE_PATH)).body.run;
    for (const [choiceId, revision] of [[oldChoice, 0], [oldChoice, finished.revision], [liftChoiceId(), finished.revision]]) {
      const res = await choose(studentA, run.id, choiceId, revision);
      assert.equal(res.status, 409, `${choiceId} @${revision}`);
      assert.match(res.body.message, /already finished/);
    }
    const stored = await runInDb();
    assert.deepEqual([stored.steps.length, stored.pointsEarned, stored.outcome], [2, 20, "safe"]);
  });

  it("only the learner who owns a run can take steps in it (404 for anyone else)", async () => {
    const choiceId = pick(run, "Crawl low");
    for (const as of [studentA2, teacherA, studentB, adminA, superAdmin]) {
      assert.equal((await choose(as, run.id, choiceId, 0)).status, as === adminA || as === superAdmin ? 403 : 404);
    }
    assert.equal((await runInDb()).steps.length, 0);
  });

  it("a run can't be continued once its simulation is no longer visible", async () => {
    await setStatus(adminA, sim.id, "draft");
    assert.equal((await choose(studentA, run.id, pick(run, "Crawl low"), 0)).status, 404);
    assert.equal((await runInDb()).steps.length, 0);
  });
});

describe("editing a scenario while a run is in progress", () => {
  it("the run keeps its own frozen copy; new runs get the new scenario", async () => {
    const sim = await publishedSimulation(adminA, moduleA);
    const run = (await startRun(studentA, sim.id)).body.run;
    const oldCrawl = pick(run, "Crawl low");

    // The manager takes the simulation down, rewrites the opening scene and the points, and republishes.
    assert.equal((await setStatus(adminA, sim.id, "draft")).status, 200);
    const edited = fireScenario();
    edited.scenes[0].text = "EDITED: a completely different opening scene.";
    edited.scenes[0].choices[0].text = "EDITED: leave straight away";
    edited.scenes[1].choices[0].points = 50; // the old scenario gave 10 here
    assert.equal((await saveScenario(adminA, sim.id, edited)).status, 200);

    // While it is a draft the learner can still read the run but not continue it.
    assert.equal((await getRun(studentA, run.id)).body.run.currentScene.text, run.currentScene.text);
    assert.equal((await choose(studentA, run.id, oldCrawl, 0)).status, 404);

    assert.equal((await setStatus(adminA, sim.id, "published")).status, 200);

    // The run in progress is unchanged and follows the OLD path through the old choice IDs.
    const same = (await getRun(studentA, run.id)).body.run;
    assert.equal(same.currentScene.title, "Smoke in the corridor");
    assert.ok(!JSON.stringify(same).includes("EDITED"));
    const moved = await choose(studentA, run.id, oldCrawl, 0);
    assert.equal(moved.status, 200, moved.text);
    assert.equal(moved.body.run.currentScene.title, "The stairwell");
    assert.equal(moved.body.run.status, "in_progress");
    const done = await play(studentA, moved.body.run, "Go down");
    assert.deepEqual([done.body.run.status, done.body.run.pointsEarned, done.body.run.maxPoints], ["completed", 20, 20], "old points");

    // A new run uses the edited scenario: new text, and the new points.
    const fresh = (await startRun(studentA, sim.id)).body.run;
    assert.equal(fresh.currentScene.text, "EDITED: a completely different opening scene.");
    const second = await play(studentA, fresh, "EDITED: leave straight away", "Go down");
    assert.deepEqual([second.body.run.status, second.body.run.pointsEarned, second.body.run.maxPoints], ["completed", 60, 60], "new points");
  });

  it("editing never touches runs that already finished", async () => {
    const sim = await publishedSimulation(adminA, moduleA);
    const finished = (await play(studentA, (await startRun(studentA, sim.id)).body.run, ...SAFE_PATH)).body.run;
    await setStatus(adminA, sim.id, "draft");
    const edited = fireScenario();
    edited.scenes[3].debrief = "EDITED debrief that learners did not see.";
    await saveScenario(adminA, sim.id, edited);
    await setStatus(adminA, sim.id, "published");
    const again = (await getRun(studentA, finished.id)).body.run;
    assert.equal(again.ending.debrief, finished.ending.debrief);
    assert.equal(again.pointsEarned, 20);
  });
});

describe("results and privacy", () => {
  let sim;
  beforeEach(async () => {
    sim = await publishedSimulation(adminA, moduleA);
  });

  it("learners see only their own runs", async () => {
    const mine = (await play(studentA, (await startRun(studentA, sim.id)).body.run, ...SAFE_PATH)).body.run;
    const theirs = (await play(studentA2, (await startRun(studentA2, sim.id)).body.run, ...UNSAFE_PATH)).body.run;

    const list = await call("GET", "/api/simulation-runs", studentA.cookie);
    assert.deepEqual(list.body.runs.map((r) => r.id), [mine.id]);
    assert.equal(list.body.runs[0].simulationTitle, sim.title);
    assert.equal((await call("GET", `/api/simulations/${sim.id}/runs`, studentA.cookie)).body.runs.length, 1);

    assert.equal((await getRun(studentA, theirs.id)).status, 404);
    assert.equal((await getRun(studentB, mine.id)).status, 404);
    assert.equal((await getRun(publicStudent, mine.id)).status, 404);
  });

  it("an unfinished run's summary doesn't show points yet", async () => {
    await play(studentA, (await startRun(studentA, sim.id)).body.run, "Crawl low");
    const summary = (await call("GET", "/api/simulation-runs", studentA.cookie)).body.runs[0];
    assert.deepEqual([summary.status, summary.pointsEarned, summary.outcome, summary.stepCount], ["in_progress", null, null, 1]);
  });

  it("admins see the results they are allowed to see", async () => {
    await play(studentA, (await startRun(studentA, sim.id)).body.run, ...SAFE_PATH);
    await play(studentA2, (await startRun(studentA2, sim.id)).body.run, ...UNSAFE_PATH);

    for (const as of [adminA, superAdmin]) {
      const res = await call("GET", `/api/simulations/${sim.id}/results?limit=1&page=2`, as.cookie);
      assert.equal(res.status, 200);
      assert.equal(res.body.runs.length, 1);
      assert.deepEqual(res.body.analytics.outcomeCounts, {
        total: 2,
        safe: 1,
        partial: 0,
        unsafe: 1,
        inProgress: 0,
      });
      assert.equal(res.body.analytics.commonUnsafeChoices.length, 2);
      assert.deepEqual(
        res.body.analytics.commonUnsafeChoices.map((c) => [c.sceneKey, c.choiceText, c.count]).sort(),
        [
          ["lift", "Force the doors open", 1],
          ["start", "Take the lift", 1],
        ]
      );
    }
    const allForAdminA = await call("GET", `/api/simulations/${sim.id}/results`, adminA.cookie);
    assert.deepEqual(allForAdminA.body.runs.map((r) => r.learner.id).sort(), [String(studentA.user._id), String(studentA2.user._id)].sort());
    assert.deepEqual(allForAdminA.body.runs.map((r) => r.outcome).sort(), ["safe", "unsafe"]);
    assert.equal((await call("GET", `/api/simulations/${sim.id}/results`, adminB.cookie)).status, 404, "other institution");
    for (const as of [studentA, teacherA]) assert.equal((await call("GET", `/api/simulations/${sim.id}/results`, as.cookie)).status, 403);
  });

  it("institution admins open only runs by their own institution's learners; global results are split by institution", async () => {
    const globalSim = await publishedSimulation(superAdmin, globalModule);
    const runA = (await play(studentA, (await startRun(studentA, globalSim.id)).body.run, ...SAFE_PATH)).body.run;
    const runB = (await play(studentB, (await startRun(studentB, globalSim.id)).body.run, ...SAFE_PATH)).body.run;

    assert.equal((await getRun(adminA, runA.id)).status, 200);
    assert.equal((await getRun(adminA, runB.id)).status, 404);
    assert.equal((await getRun(adminB, runB.id)).status, 200);
    assert.equal((await getRun(superAdmin, runA.id)).status, 200);

    const resA = await call("GET", `/api/simulations/${globalSim.id}/results`, adminA.cookie);
    assert.deepEqual(resA.body.runs.map((r) => r.id), [runA.id]);
    assert.equal(resA.body.analytics.outcomeCounts.total, 1);

    const resSuper = await call("GET", `/api/simulations/${globalSim.id}/results`, superAdmin.cookie);
    assert.equal(resSuper.body.runs.length, 2);
    assert.equal(resSuper.body.analytics.outcomeCounts.total, 2);
  });

  it("a simulation with runs can't be deleted, one without can", async () => {
    await startRun(studentA, sim.id);
    const res = await call("DELETE", `/api/simulations/${sim.id}`, adminA.cookie);
    assert.equal(res.status, 409);
    assert.equal(await Simulation.countDocuments(), 1);

    const unused = await createSimulation(adminA, moduleA);
    assert.equal((await call("DELETE", `/api/simulations/${unused.id}`, adminA.cookie)).status, 200);
    assert.equal(await Simulation.countDocuments(), 1);
  });
});

describe("deleting a learning module that has simulations", () => {
  it("is refused (409) and keeps the module, its simulation and its runs", async () => {
    const sim = await publishedSimulation(adminA, moduleA);
    await startRun(studentA, sim.id);

    const res = await call("DELETE", `/api/modules/${moduleA}`, adminA.cookie);
    assert.equal(res.status, 409, res.text);
    assert.match(res.body.message, /simulations/);
    assert.equal((await call("GET", `/api/modules/${moduleA}`, adminA.cookie)).status, 200);
    assert.equal(await Simulation.countDocuments({ learningModule: moduleA }), 1);
    assert.equal(await SimulationRun.countDocuments({ simulation: sim.id }), 1);
    // Learners can still open the simulation, so nothing is orphaned.
    assert.equal((await call("GET", `/api/simulations/${sim.id}`, studentA.cookie)).status, 200);
  });

  it("is refused for a draft simulation too, and allowed once the simulation is deleted", async () => {
    const draft = await createSimulation(superAdmin, globalModule);
    assert.equal((await call("DELETE", `/api/modules/${globalModule}`, superAdmin.cookie)).status, 409);
    assert.equal((await call("DELETE", `/api/simulations/${draft.id}`, superAdmin.cookie)).status, 200);
    assert.equal((await call("DELETE", `/api/modules/${globalModule}`, superAdmin.cookie)).status, 200);
  });
});

