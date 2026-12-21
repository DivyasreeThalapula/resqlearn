import { RUN_STATUSES } from "./simulation.constants.js";
import { toRunInProgress, toRunResult, toRunSummary } from "./simulation.serializer.js";
import {
  assertRunSimulationAccessible,
  chooseOption,
  findAccessibleRun,
  findOwnRun,
  listMyRuns,
  listSimulationResults,
  startRun,
} from "./simulationRun.service.js";

/** In progress → the current scene only; finished → the full result. */
const view = (run) => (run.status === RUN_STATUSES.IN_PROGRESS ? toRunInProgress(run) : toRunResult(run));

export const start = async (req, res) => {
  const { run, resumed } = await startRun(req.user, req.simulation);
  res.status(resumed ? 200 : 201).json({
    success: true,
    message: resumed ? "Continuing your run" : "Run started",
    run: toRunInProgress(run),
  });
};

export const myRunsForSimulation = async (req, res) => {
  const { items, pagination } = await listMyRuns(req.user, { page: 1, limit: 50, simulation: req.simulation._id });
  res.status(200).json({ success: true, runs: items.map((r) => toRunSummary(r)), pagination });
};

export const myRuns = async (req, res) => {
  const { items, pagination, titles } = await listMyRuns(req.user, req.validated.query);
  res.status(200).json({
    success: true,
    runs: items.map((r) => toRunSummary(r, { simulationTitle: titles[String(r.simulation)] ?? null })),
    pagination,
  });
};

export const results = async (req, res) => {
  const { items, pagination, learners, analytics } = await listSimulationResults(req.user, req.simulation, req.validated.query);
  res.status(200).json({
    success: true,
    runs: items.map((r) => toRunSummary(r, { learner: learners[String(r.user)] ?? null })),
    pagination,
    analytics,
  });
};

export const getOne = async (req, res) => {
  const run = await findAccessibleRun(req.user, req.validated.params.runId);
  res.status(200).json({ success: true, run: view(run) });
};

export const choose = async (req, res) => {
  const run = await findOwnRun(req.user, req.validated.params.runId);
  await assertRunSimulationAccessible(req.user, run);
  const updated = await chooseOption(req.user, run, req.body);
  res.status(200).json({
    success: true,
    message: updated.status === RUN_STATUSES.COMPLETED ? "Simulation finished" : "Choice saved",
    run: view(updated),
  });
};
