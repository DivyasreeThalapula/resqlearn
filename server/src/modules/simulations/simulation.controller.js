import { isLearner } from "../learning/learning.access.js";
import { RUN_STATUSES } from "./simulation.constants.js";
import { toManagerScenario, toPublicSimulation } from "./simulation.serializer.js";
import {
  createSimulation,
  deleteSimulation,
  hasRuns,
  listSimulations,
  moduleTitles,
  saveScenario,
  setSimulationStatus,
  updateSimulation,
} from "./simulation.service.js";
import SimulationRun from "./simulationRun.model.js";

/** For learners: how many runs they used and any run in progress, per simulation. */
const learnerRunInfo = async (user, simulations) => {
  const groups = await SimulationRun.aggregate([
    { $match: { user: user._id, simulation: { $in: simulations.map((s) => s._id) } } },
    {
      $group: {
        _id: "$simulation",
        used: { $sum: 1 },
        inProgress: { $max: { $cond: [{ $eq: ["$status", RUN_STATUSES.IN_PROGRESS] }, "$_id", null] } },
      },
    },
  ]);
  const bySimulation = Object.fromEntries(groups.map((g) => [String(g._id), g]));
  return (simulation) => {
    const info = bySimulation[String(simulation._id)];
    const used = info?.used ?? 0;
    return {
      myRuns: {
        used,
        remaining: Math.max(0, simulation.maxRuns - used),
        inProgressRunId: info?.inProgress ? String(info.inProgress) : null,
      },
    };
  };
};

export const list = async (req, res) => {
  const { items, pagination } = await listSimulations(req.user, req.validated.query);
  const titles = await moduleTitles(items.map((s) => s.learningModule));
  const extra = isLearner(req.user) ? await learnerRunInfo(req.user, items) : () => ({});
  res.status(200).json({
    success: true,
    simulations: items.map((s) =>
      toPublicSimulation(s, req.user, { moduleTitle: titles[String(s.learningModule)] ?? null, ...extra(s) })
    ),
    pagination,
  });
};

export const create = async (req, res) => {
  const simulation = await createSimulation(req.user, req.body);
  res.status(201).json({
    success: true,
    message: "Simulation created as a draft",
    simulation: toPublicSimulation(simulation, req.user, { hasRuns: false }),
  });
};

export const getOne = async (req, res) => {
  const { simulation, user } = req;
  const titles = await moduleTitles([simulation.learningModule]);
  const extras = { moduleTitle: titles[String(simulation.learningModule)] ?? null };
  if (isLearner(user)) Object.assign(extras, (await learnerRunInfo(user, [simulation]))(simulation));
  const view = toPublicSimulation(simulation, user, extras);
  if (view.canManage) view.hasRuns = Boolean(await hasRuns(simulation._id));
  res.status(200).json({ success: true, simulation: view });
};

export const update = async (req, res) => {
  const simulation = await updateSimulation(req.simulation, req.body, req.user);
  res.status(200).json({ success: true, message: "Simulation updated", simulation: toPublicSimulation(simulation, req.user) });
};

export const setStatus = async (req, res) => {
  const simulation = await setSimulationStatus(req.simulation, req.body.status, req.user);
  res.status(200).json({
    success: true,
    message: simulation.status === "published" ? "Simulation published" : "Simulation moved back to draft",
    simulation: toPublicSimulation(simulation, req.user),
  });
};

export const remove = async (req, res) => {
  await deleteSimulation(req.simulation);
  res.status(200).json({ success: true, message: "Simulation deleted" });
};

// ----- Scenario (managers only; includes ratings and where each choice leads) -----

export const getScenario = async (req, res) => {
  res.status(200).json({ success: true, scenario: toManagerScenario(req.simulation) });
};

export const putScenario = async (req, res) => {
  const simulation = await saveScenario(req.simulation, req.body, req.user);
  res.status(200).json({
    success: true,
    message: "Scenario saved",
    scenario: toManagerScenario(simulation),
    simulation: toPublicSimulation(simulation, req.user),
  });
};
