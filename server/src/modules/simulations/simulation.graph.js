import { SCENE_TYPES, SIMULATION_LIMITS as L } from "./simulation.constants.js";

const { DECISION, ENDING } = SCENE_TYPES;

/**
 * Checks a scenario ({ startScene, scenes }) before it may be published and
 * returns a list of { field, message } problems (empty = fine). Every message
 * that is about one scene starts with its title, and `field` is its key.
 *
 * Rules (decision D1: forward only):
 *  - a start scene that is a decision, and at least one ending;
 *  - every decision has 2–4 choices, each leading to a scene that exists;
 *  - every ending has an outcome and a debrief, and no choices;
 *  - no loops: a choice may never lead back to a scene already on the path;
 *  - every scene can be reached from the start.
 * With those rules "every path reaches an ending" follows: a path can only stop
 * at a scene with no way forward, and only endings have none.
 * Pure function: no database.
 */
export const scenarioProblems = ({ startScene, scenes = [] }) => {
  const problems = [];
  const about = (scene, message) =>
    problems.push(scene ? { field: scene.key, message: `Scene "${scene.title}": ${message}` } : { field: null, message });

  if (scenes.length === 0) return [{ field: null, message: "Add at least one scene before publishing" }];

  const byKey = new Map(scenes.map((scene) => [scene.key, scene]));
  // Only decisions lead anywhere; choices wrongly left on an ending are reported below and not followed.
  const forward = (scene) => (scene.type === DECISION ? (scene.choices ?? []) : []);
  if (byKey.size !== scenes.length) about(null, "Scene keys must all be different");
  const start = byKey.get(startScene);
  if (!start) about(null, "Choose the scene where the simulation starts");
  else if (start.type !== DECISION) about(start, "the starting scene must be a decision, not an ending");
  if (!scenes.some((scene) => scene.type === ENDING)) about(null, "Add at least one ending");

  for (const scene of scenes) {
    const choices = scene.choices ?? [];
    if (scene.type === ENDING) {
      if (choices.length > 0) about(scene, "an ending can't have choices");
      if (!scene.outcome) about(scene, "this ending needs an outcome (safe, partial or unsafe)");
      if (!scene.debrief) about(scene, "this ending needs a debrief");
      continue;
    }
    if (choices.length < L.choicesMin || choices.length > L.choicesMax) {
      about(scene, `needs ${L.choicesMin}–${L.choicesMax} choices (it has ${choices.length})`);
    }
    for (const choice of choices) {
      if (!byKey.has(choice.nextScene)) about(scene, `the choice "${choice.text}" leads to a scene that doesn't exist`);
    }
  }

  // Loops: depth-first search; reaching a scene that is still "open" means a choice leads back.
  const state = new Map(); // key → "open" | "done"
  const visit = (scene) => {
    state.set(scene.key, "open");
    for (const choice of forward(scene)) {
      const next = byKey.get(choice.nextScene);
      if (!next) continue;
      if (state.get(next.key) === "open") {
        about(scene, `the choice "${choice.text}" leads back to "${next.title}", and simulations can't loop`);
      } else if (!state.has(next.key)) {
        visit(next);
      }
    }
    state.set(scene.key, "done");
  };
  for (const scene of scenes) if (!state.has(scene.key)) visit(scene);

  // Reachability from the start scene.
  if (start) {
    const reached = new Set([start.key]);
    const queue = [start];
    while (queue.length > 0) {
      for (const choice of forward(queue.shift())) {
        const next = byKey.get(choice.nextScene);
        if (next && !reached.has(next.key)) {
          reached.add(next.key);
          queue.push(next);
        }
      }
    }
    for (const scene of scenes) if (!reached.has(scene.key)) about(scene, "this scene can't be reached from the start");
  }

  return problems;
};

/** The most points anyone can earn on a (valid, loop-free) scenario: the best path from the start. */
export const maxPossiblePoints = ({ startScene, scenes = [] }) => {
  const byKey = new Map(scenes.map((scene) => [scene.key, scene]));
  const best = new Map();
  const from = (key) => {
    if (best.has(key)) return best.get(key);
    const scene = byKey.get(key);
    const value = !scene || scene.type === ENDING ? 0 : Math.max(0, ...(scene.choices ?? []).map((c) => c.points + from(c.nextScene)));
    best.set(key, value);
    return value;
  };
  return from(startScene);
};
