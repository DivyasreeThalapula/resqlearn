import ApiError from "../../utils/ApiError.js";
import { canManageModule } from "../learning/learning.access.js";
import { findVisibleSimulation } from "./simulation.service.js";

/** Loads the simulation in the URL if this user may see it (404 otherwise). */
export const loadVisibleSimulation = async (req, res, next) => {
  req.simulation = await findVisibleSimulation(req.user, req.validated.params.id);
  next();
};

/** Only the simulation's managers (same rule as its learning module) may change it. */
export const requireSimulationManager = (req, res, next) => {
  if (!canManageModule(req.user, req.simulation)) throw ApiError.forbidden("You don't have permission to change this simulation");
  next();
};
