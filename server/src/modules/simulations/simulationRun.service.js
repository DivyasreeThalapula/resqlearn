import ApiError from "../../utils/ApiError.js";
import { paginate } from "../../utils/pagination.js";
import User from "../users/user.model.js";
import { runAccessFilter } from "./simulation.access.js";
import { RUN_STATUSES, SCENE_TYPES, SIMULATION_STATUSES } from "./simulation.constants.js";
import { maxPossiblePoints } from "./simulation.graph.js";
import Simulation from "./simulation.model.js";
import { findVisibleSimulation } from "./simulation.service.js";
import SimulationRun from "./simulationRun.model.js";

const { IN_PROGRESS, COMPLETED } = RUN_STATUSES;

const finished = () => ApiError.conflict("This run has already finished");
const stale = () =>
  ApiError.conflict("This step was already submitted, or the run has moved on. Reload the run and try again.");

/** The logged-in user's own run (404 for anyone else's, even with a valid ID). */
export const findOwnRun = async (user, runId) => {
  const run = await SimulationRun.findOne({ _id: runId, user: user._id });
  if (!run) throw ApiError.notFound("Run not found");
  return run;
};

/** For learners working on a run: the simulation must still be published and visible to them. */
export const assertRunSimulationAccessible = (user, run) => findVisibleSimulation(user, run.simulation);

/**
 * Starts a new run, or returns the one already in progress (a learner has at
 * most one unfinished run per simulation). Takes a frozen copy of the scenario.
 */
export const startRun = async (user, simulation) => {
  if (simulation.status !== SIMULATION_STATUSES.PUBLISHED) throw ApiError.notFound("Simulation not found");

  const active = await SimulationRun.findOne({ simulation: simulation._id, user: user._id, status: IN_PROGRESS });
  if (active) return { run: active, resumed: true };

  const used = await SimulationRun.countDocuments({ simulation: simulation._id, user: user._id });
  if (used >= simulation.maxRuns) throw ApiError.conflict(`You have used all ${simulation.maxRuns} runs for this simulation`);

  const scenario = simulation.toObject();
  try {
    const run = await SimulationRun.create({
      simulation: simulation._id,
      user: user._id,
      institution: user.institution ?? null,
      runNumber: used + 1,
      startScene: scenario.startScene,
      currentScene: scenario.startScene,
      scenes: scenario.scenes,
      maxPoints: maxPossiblePoints(scenario),
      startedAt: new Date(),
    });
    return { run, resumed: false };
  } catch (error) {
    // Two "start" clicks at once: the unique indexes let only one through.
    if (error?.code !== 11000) throw error;
    const existing = await SimulationRun.findOne({ simulation: simulation._id, user: user._id, status: IN_PROGRESS });
    if (existing) return { run: existing, resumed: true };
    throw ApiError.conflict("Your run couldn't be started. Please try again.");
  }
};

/**
 * Takes one step. The server decides everything from the run's frozen copy:
 * the client sends only a choice ID and the revision it saw, never the next
 * scene, points or rating. Refused when:
 *   - the run already ended (409);
 *   - the revision is old, e.g. a double submission or a stale page (409);
 *   - the choice isn't one of the CURRENT scene's choices (400).
 * The final update only matches the exact revision and scene, so two requests
 * at the same moment can never both be applied.
 */
export const chooseOption = async (user, run, { choiceId, revision }) => {
  if (run.status !== IN_PROGRESS) throw finished();
  if (revision !== run.revision) throw stale();

  const scene = run.scenes.find((s) => s.key === run.currentScene);
  const choice = scene?.type === SCENE_TYPES.DECISION ? scene.choices.find((c) => String(c._id) === choiceId) : null;
  if (!choice) throw ApiError.badRequest("That choice doesn't belong to the current scene");

  const next = run.scenes.find((s) => s.key === choice.nextScene);
  if (!next) throw ApiError.conflict("This simulation has a broken link between scenes. Please tell your teacher.");

  const now = new Date();
  const ends = next.type === SCENE_TYPES.ENDING;
  const updated = await SimulationRun.findOneAndUpdate(
    { _id: run._id, user: user._id, status: IN_PROGRESS, revision, currentScene: scene.key },
    {
      $push: { steps: { scene: scene.key, choice: choice._id, points: choice.points, at: now } },
      $inc: { revision: 1, pointsEarned: choice.points },
      $set: { currentScene: next.key, ...(ends && { status: COMPLETED, outcome: next.outcome, completedAt: now }) },
    },
    { returnDocument: "after" }
  );
  if (updated) return updated;

  const latest = await SimulationRun.findById(run._id);
  throw latest?.status === COMPLETED ? finished() : stale();
};

/** { simulationId: title } for run lists. */
const simulationTitles = async (simulationIds) => {
  const simulations = await Simulation.find({ _id: { $in: simulationIds } }).select("title").lean();
  return Object.fromEntries(simulations.map((s) => [String(s._id), s.title]));
};

/** The logged-in learner's own runs, newest first. */
export const listMyRuns = async (user, { page, limit, simulation }) => {
  const filter = { user: user._id, ...(simulation && { simulation }) };
  const { items, pagination } = await paginate(SimulationRun, filter, { page, limit, sort: { createdAt: -1 } });
  return { items, pagination, titles: await simulationTitles(items.map((r) => r.simulation)) };
};

/** Results of one simulation that this admin may see (their institution's learners, or everyone for super admins). */
export const listSimulationResults = async (user, simulation, { page, limit }) => {
  const filter = { simulation: simulation._id, ...runAccessFilter(user) };
  const { items, pagination } = await paginate(SimulationRun, filter, { page, limit, sort: { createdAt: -1 } });
  const learners = await User.find({ _id: { $in: items.map((r) => r.user) } }).select("name email").lean();
  const byId = Object.fromEntries(learners.map((l) => [String(l._id), { id: String(l._id), name: l.name, email: l.email }]));
  return { items, pagination, learners: byId };
};

/** One run, if this user may see it; 404 otherwise (so guessed IDs reveal nothing). */
export const findAccessibleRun = async (user, runId) => {
  const run = await SimulationRun.findOne({ _id: runId, ...runAccessFilter(user) });
  if (!run) throw ApiError.notFound("Run not found");
  return run;
};
