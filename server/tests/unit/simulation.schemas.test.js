import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createSimulationSchema,
  scenarioSchema,
  submitChoiceSchema,
  updateSimulationSchema,
} from "../../src/modules/simulations/simulation.schemas.js";
import { fireScenario } from "../helpers/simulationFixtures.js";

const ID = "64b7f0f2a1b2c3d4e5f60718";
const fields = (result) => result.error.issues.map((i) => i.path.join(".") || i.keys?.join(",")).sort();

describe("scenarioSchema (saving a draft scenario)", () => {
  it("accepts the example scenario", () => {
    assert.equal(scenarioSchema.safeParse(fireScenario()).success, true);
  });

  it("accepts an unfinished draft: no start scene, a decision with no choices yet", () => {
    const draft = { startScene: null, scenes: [{ key: "start", type: "decision", title: "First scene", text: "Something happens here." }] };
    const parsed = scenarioSchema.safeParse(draft);
    assert.equal(parsed.success, true);
    assert.deepEqual(parsed.data.scenes[0].choices, []);
  });

  it("rejects bad keys, ratings, points and more than 4 choices", () => {
    const scenario = fireScenario();
    scenario.scenes[0].key = "Not A Key!";
    scenario.scenes[1].choices[0].safetyRating = "great";
    scenario.scenes[1].choices[1].points = 2.5;
    scenario.scenes[2].choices[0].points = 101;
    const extra = scenario.scenes[0].choices[0];
    scenario.scenes[0].choices.push(extra, extra, extra);
    const result = scenarioSchema.safeParse(scenario);
    assert.equal(result.success, false);
    const messages = result.error.issues.map((i) => i.message).join(" | ");
    assert.match(messages, /lowercase letters/);
    assert.match(messages, /safe, partial or unsafe/);
    assert.match(messages, /whole number/);
    assert.match(messages, /at most 100/);
    assert.match(messages, /at most 4 choices/);
  });

  it("rejects duplicate keys, a start scene that doesn't exist, and unknown fields", () => {
    const duplicate = fireScenario();
    duplicate.scenes[1].key = "start";
    assert.equal(scenarioSchema.safeParse(duplicate).success, false);

    assert.equal(scenarioSchema.safeParse({ ...fireScenario(), startScene: "nowhere" }).success, false);

    const sneaky = fireScenario();
    sneaky.scenes[0].choices[0].isCorrect = true;
    assert.equal(scenarioSchema.safeParse(sneaky).success, false);
  });

  it("a decision can't carry an outcome and an ending needs one", () => {
    const decision = fireScenario();
    decision.scenes[0].outcome = "safe";
    assert.equal(scenarioSchema.safeParse(decision).success, false);

    const ending = fireScenario();
    delete ending.scenes[3].outcome;
    assert.equal(scenarioSchema.safeParse(ending).success, false);
  });
});

describe("choice IDs in a saved scenario", () => {
  it("accepts the IDs returned by GET /scenes, so the scenario can be saved back as read", () => {
    const scenario = fireScenario();
    scenario.scenes[0].choices[0].id = ID;
    const result = scenarioSchema.safeParse(scenario);
    assert.equal(result.success, true);
    assert.equal(result.data.scenes[0].choices[0].id, ID);
  });

  it("rejects a malformed ID and the same ID on two choices", () => {
    const malformed = fireScenario();
    malformed.scenes[0].choices[0].id = "not-an-id";
    assert.equal(scenarioSchema.safeParse(malformed).success, false);

    const duplicated = fireScenario();
    duplicated.scenes[0].choices[0].id = ID;
    duplicated.scenes[1].choices[1].id = ID.toUpperCase();
    const result = scenarioSchema.safeParse(duplicated);
    assert.equal(result.success, false);
    assert.deepEqual(fields(result), ["scenes"]);
  });
});

describe("submitChoiceSchema", () => {
  it("takes only a choice ID and a revision", () => {
    assert.equal(submitChoiceSchema.safeParse({ choiceId: ID, revision: 0 }).success, true);
  });

  it("rejects anything the server decides: points, ratings, the next scene", () => {
    for (const extra of [{ points: 10 }, { safetyRating: "safe" }, { nextScene: "safe-end" }, { correct: true }]) {
      assert.equal(submitChoiceSchema.safeParse({ choiceId: ID, revision: 0, ...extra }).success, false, JSON.stringify(extra));
    }
  });

  it("needs a valid ID and a whole, non-negative revision", () => {
    assert.deepEqual(fields(submitChoiceSchema.safeParse({ choiceId: "nope", revision: 0 })), ["choiceId"]);
    assert.deepEqual(fields(submitChoiceSchema.safeParse({ choiceId: ID })), ["revision"]);
    for (const revision of [-1, 1.5, "1"]) assert.equal(submitChoiceSchema.safeParse({ choiceId: ID, revision }).success, false);
  });
});

describe("simulation settings", () => {
  it("validates the run limit", () => {
    assert.equal(createSimulationSchema.safeParse({ learningModule: ID, title: "Fire drill", maxRuns: 3 }).success, true);
    for (const maxRuns of [0, 21, 1.5]) {
      assert.equal(createSimulationSchema.safeParse({ learningModule: ID, title: "Fire drill", maxRuns }).success, false);
    }
  });

  it("never accepts ownership, status or the scenario on create or update", () => {
    for (const extra of [{ scope: "global" }, { institution: ID }, { status: "published" }, { scenes: [] }, { startScene: "start" }]) {
      assert.equal(createSimulationSchema.safeParse({ learningModule: ID, title: "Fire drill", ...extra }).success, false, JSON.stringify(extra));
      assert.equal(updateSimulationSchema.safeParse({ title: "Fire drill", ...extra }).success, false, JSON.stringify(extra));
    }
    assert.equal(updateSimulationSchema.safeParse({}).success, false);
  });
});
