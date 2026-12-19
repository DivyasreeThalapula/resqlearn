import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { maxPossiblePoints, scenarioProblems } from "../../src/modules/simulations/simulation.graph.js";
import { fireScenario } from "../helpers/simulationFixtures.js";

const messages = (scenario) => scenarioProblems(scenario).map((p) => p.message);
const scene = (scenario, key) => scenario.scenes.find((s) => s.key === key);
const about = (scenario, key) => scenarioProblems(scenario).filter((p) => p.field === key).map((p) => p.message);

describe("scenarioProblems (the publish rules)", () => {
  it("accepts a valid scenario", () => {
    assert.deepEqual(scenarioProblems(fireScenario()), []);
  });

  it("refuses an empty simulation, a missing start scene and a missing ending", () => {
    assert.deepEqual(messages({ startScene: undefined, scenes: [] }), ["Add at least one scene before publishing"]);
    assert.ok(messages({ ...fireScenario(), startScene: null }).includes("Choose the scene where the simulation starts"));
    assert.ok(messages({ ...fireScenario(), startScene: "nowhere" }).includes("Choose the scene where the simulation starts"));

    const noEnding = fireScenario();
    noEnding.scenes = noEnding.scenes.filter((s) => s.type === "decision");
    assert.ok(messages(noEnding).includes("Add at least one ending"));
  });

  it("refuses an ending as the start scene", () => {
    const scenario = { ...fireScenario(), startScene: "safe-end" };
    assert.deepEqual(about(scenario, "safe-end"), ['Scene "Everyone is safe": the starting scene must be a decision, not an ending']);
  });

  it("needs 2–4 choices in every decision, and names the scene", () => {
    const one = fireScenario();
    scene(one, "stairs").choices.pop();
    assert.deepEqual(scenarioProblems(one), [{ field: "stairs", message: 'Scene "The stairwell": needs 2–4 choices (it has 1)' }]);

    const none = fireScenario();
    scene(none, "lift").choices = [];
    assert.deepEqual(about(none, "lift"), ['Scene "The lift stops": needs 2–4 choices (it has 0)']);

    const five = fireScenario();
    const extra = scene(five, "start").choices[0];
    scene(five, "start").choices.push(extra, extra, extra);
    assert.deepEqual(messages(five), ['Scene "Smoke in the corridor": needs 2–4 choices (it has 5)']);
  });

  it("refuses a choice that leads to a scene that doesn't exist", () => {
    const scenario = fireScenario();
    scene(scenario, "lift").choices[1].nextScene = "nowhere";
    assert.deepEqual(about(scenario, "lift"), ['Scene "The lift stops": the choice "Force the doors open" leads to a scene that doesn\'t exist']);
  });

  it("refuses loops, including a choice that leads to its own scene", () => {
    const back = fireScenario();
    scene(back, "stairs").choices[1].nextScene = "start";
    assert.deepEqual(messages(back), [
      'Scene "The stairwell": the choice "Go back for your bag" leads back to "Smoke in the corridor", and simulations can\'t loop',
    ]);

    const self = fireScenario();
    scene(self, "lift").choices[0].nextScene = "lift";
    assert.deepEqual(messages(self), [
      'Scene "The lift stops": the choice "Press the alarm and call for help" leads back to "The lift stops", and simulations can\'t loop',
    ]);
  });

  it("refuses scenes that can't be reached, naming each one", () => {
    const scenario = fireScenario();
    scenario.scenes.push({
      key: "orphan",
      type: "decision",
      title: "Orphan room",
      text: "Nobody ever gets here.",
      choices: [
        { text: "Wait", nextScene: "safe-end", feedback: "Waiting wastes time.", safetyRating: "partial", points: 1 },
        { text: "Leave", nextScene: "safe-end", feedback: "Leaving is right.", safetyRating: "safe", points: 2 },
      ],
    });
    assert.deepEqual(scenarioProblems(scenario), [{ field: "orphan", message: 'Scene "Orphan room": this scene can\'t be reached from the start' }]);
  });

  it("refuses endings that have choices, no outcome or no debrief", () => {
    const scenario = fireScenario();
    const ending = scene(scenario, "unsafe-end");
    ending.choices = [{ text: "Try again", nextScene: "start", feedback: "Not allowed.", safetyRating: "safe", points: 1 }];
    delete ending.outcome;
    delete ending.debrief;
    assert.deepEqual(messages(scenario), [
      'Scene "Trapped": an ending can\'t have choices',
      'Scene "Trapped": this ending needs an outcome (safe, partial or unsafe)',
      'Scene "Trapped": this ending needs a debrief',
    ]);
  });
});

describe("maxPossiblePoints", () => {
  it("is the best path from the start scene", () => {
    assert.equal(maxPossiblePoints(fireScenario()), 20);
  });

  it("follows the best path even when it starts with a low-scoring choice", () => {
    const scenario = fireScenario();
    scene(scenario, "start").choices[1].points = 1; // lift path now: 1 + 5 = 6, still below 20
    assert.equal(maxPossiblePoints(scenario), 20);
    scene(scenario, "start").choices[0].points = 0; // stairs path: 0 + 10
    scene(scenario, "start").choices[1].points = 50; // lift path: 50 + 5
    assert.equal(maxPossiblePoints(scenario), 55);
  });
});
