import { canManageModule } from "../learning/learning.access.js";
import { serializeGovernance } from "../review/review.service.js";

const id = (value) => (value ? String(value._id ?? value) : null);

export const toPublicSimulation = (simulation, user, extras = {}) => ({
  id: String(simulation._id),
  title: simulation.title,
  description: simulation.description ?? null,
  learningModule: id(simulation.learningModule),
  scope: simulation.scope,
  institution: id(simulation.institution),
  status: simulation.status,
  publishedAt: simulation.publishedAt ?? null,
  maxRuns: simulation.maxRuns,
  sceneCount: simulation.sceneCount,
  createdAt: simulation.createdAt,
  updatedAt: simulation.updatedAt,
  canManage: canManageModule(user, simulation),
  ...serializeGovernance(simulation, user),
  ...extras,
});

/** Managers only: the whole scenario, including where each choice leads and how it is rated. */
export const toManagerScenario = (simulation) => ({
  startScene: simulation.startScene ?? null,
  scenes: simulation.scenes.map((scene) => ({
    key: scene.key,
    type: scene.type,
    title: scene.title,
    text: scene.text,
    ...(scene.type === "decision"
      ? {
          choices: scene.choices.map((choice) => ({
            id: String(choice._id),
            text: choice.text,
            nextScene: choice.nextScene,
            feedback: choice.feedback,
            safetyRating: choice.safetyRating,
            points: choice.points,
          })),
        }
      : { outcome: scene.outcome, debrief: scene.debrief }),
  })),
});

const sceneByKey = (run, key) => run.scenes.find((scene) => scene.key === key);

const runBase = (run) => ({
  id: String(run._id),
  simulation: id(run.simulation),
  runNumber: run.runNumber,
  status: run.status,
  startedAt: run.startedAt,
  completedAt: run.completedAt ?? null,
  revision: run.revision, // the learner quotes this when choosing
  stepCount: run.steps.length,
});

/** `reveal` adds the safety rating and points of each choice: only for finished runs. */
const pastSteps = (run, { reveal }) =>
  run.steps.map((step, index) => {
    const scene = sceneByKey(run, step.scene);
    const choice = scene?.choices.find((c) => String(c._id) === String(step.choice));
    return {
      number: index + 1,
      sceneTitle: scene?.title ?? null,
      sceneText: scene?.text ?? null,
      choiceId: String(step.choice),
      choiceText: choice?.text ?? null,
      feedback: choice?.feedback ?? null,
      ...(reveal && { safetyRating: choice?.safetyRating ?? null, points: step.points }),
    };
  });

/**
 * A run still in progress. Deliberately built field by field: only the current
 * scene (title, text and the text of each choice) and the steps already taken.
 * No other scenes, no next-scene links, no safety ratings, no points.
 */
export const toRunInProgress = (run) => {
  const scene = sceneByKey(run, run.currentScene);
  return {
    ...runBase(run),
    currentScene: {
      title: scene.title,
      text: scene.text,
      choices: scene.choices.map((choice) => ({ id: String(choice._id), text: choice.text })),
    },
    steps: pastSteps(run, { reveal: false }),
  };
};

/** A finished run: the ending, the outcome, the points and how each choice was rated. */
export const toRunResult = (run) => {
  const ending = sceneByKey(run, run.currentScene);
  return {
    ...runBase(run),
    outcome: run.outcome ?? null,
    pointsEarned: run.pointsEarned,
    maxPoints: run.maxPoints,
    ending: { title: ending.title, text: ending.text, outcome: ending.outcome, debrief: ending.debrief },
    steps: pastSteps(run, { reveal: true }),
  };
};

/** One line in a history or results list (no scenes). */
export const toRunSummary = (run, { simulationTitle, learner } = {}) => ({
  id: String(run._id),
  simulation: id(run.simulation),
  ...(simulationTitle !== undefined && { simulationTitle }),
  ...(learner && { learner }),
  runNumber: run.runNumber,
  status: run.status,
  outcome: run.outcome ?? null,
  pointsEarned: run.status === "completed" ? run.pointsEarned : null,
  maxPoints: run.maxPoints,
  stepCount: run.steps.length,
  startedAt: run.startedAt,
  completedAt: run.completedAt ?? null,
});
