import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import rejectProtectedFields from "../../middleware/rejectProtectedFields.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { requireLearner, requireLearningAccess } from "../learning/learning.middleware.js";
import { ENTITY_TYPES } from "../review/review.constants.js";
import { createEntityReviewRouter } from "../review/review.routes.js";
import { ROLES } from "../users/user.roles.js";
import * as simulations from "./simulation.controller.js";
import { toPublicSimulation } from "./simulation.serializer.js";
import * as runs from "./simulationRun.controller.js";
import { loadVisibleSimulation, requireSimulationManager } from "./simulation.middleware.js";
import {
  createSimulationSchema,
  listRunsQuerySchema,
  listSimulationsQuerySchema,
  PROTECTED_SIMULATION_FIELDS,
  resultsQuerySchema,
  runParamsSchema,
  scenarioSchema,
  simulationParamsSchema,
  simulationStatusSchema,
  submitChoiceSchema,
  updateSimulationSchema,
} from "./simulation.schemas.js";

const { SUPER_ADMIN, INSTITUTION_ADMIN } = ROLES;
const serverDecides = (extra = []) =>
  rejectProtectedFields([...PROTECTED_SIMULATION_FIELDS, ...extra], "These fields are set by the server and can't be sent here");

/** /api/simulations */
export const createSimulationRouter = () => {
  const router = Router();
  router.use(authenticate, requireLearningAccess);

  router.get("/", validateQuery(listSimulationsQuerySchema), simulations.list);
  router.post("/", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), serverDecides(), validateBody(createSimulationSchema), simulations.create);

  // One simulation the user can see (404 otherwise).
  const one = Router({ mergeParams: true });
  router.use("/:id", validateParams(simulationParamsSchema), loadVisibleSimulation, one);

  one.get("/", simulations.getOne);
  one.patch("/", requireSimulationManager, serverDecides(["learningModule"]), validateBody(updateSimulationSchema), simulations.update);
  one.delete("/", requireSimulationManager, simulations.remove);
  one.patch("/status", requireSimulationManager, validateBody(simulationStatusSchema), simulations.setStatus);
  one.use("/review", requireSimulationManager, createEntityReviewRouter(ENTITY_TYPES.SIMULATION, "simulation", toPublicSimulation));

  // The scenario (scenes, choices, endings): managers only, because it holds the ratings.
  one.get("/scenes", requireSimulationManager, simulations.getScenario);
  one.put("/scenes", requireSimulationManager, validateBody(scenarioSchema), simulations.putScenario);

  // Learners: start (or continue) a run, and see their own runs of this simulation.
  one.post("/runs", requireLearner, runs.start);
  one.get("/runs", requireLearner, runs.myRunsForSimulation);

  // Admins: results they're allowed to see (institution admins: their institution's learners only).
  one.get("/results", authorize(SUPER_ADMIN, INSTITUTION_ADMIN), validateQuery(resultsQuerySchema), runs.results);

  return router;
};

/** /api/simulation-runs */
export const createSimulationRunRouter = () => {
  const router = Router();
  router.use(authenticate, requireLearningAccess);

  router.get("/", requireLearner, validateQuery(listRunsQuerySchema), runs.myRuns);
  router.get("/:runId", validateParams(runParamsSchema), runs.getOne);
  router.post("/:runId/choices", requireLearner, validateParams(runParamsSchema), validateBody(submitChoiceSchema), runs.choose);

  return router;
};
