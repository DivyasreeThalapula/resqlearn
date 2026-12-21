import Institution from "../institutions/institution.model.js";
import { canManageModule, moduleVisibilityFilter } from "../learning/learning.access.js";
import { SCOPES, titleKey } from "../learning/learning.constants.js";
import LearningModule from "../learning/learningModule.model.js";
import { visibleModuleIds } from "../learning/learningModule.service.js";
import { ROLES } from "../users/user.roles.js";
import ApiError from "../../utils/ApiError.js";
import { paginate } from "../../utils/pagination.js";
import { containsText } from "../../utils/queryParams.js";
import { ENTITY_TYPES } from "../review/review.constants.js";
import { applyContentEdit, assertNotInReview, ensureRevisionSnapshot, unpublishToDraft } from "../review/review.service.js";
import { SCENE_TYPES, SIMULATION_STATUSES } from "./simulation.constants.js";
import Simulation from "./simulation.model.js";
import SimulationRun from "./simulationRun.model.js";

const DUPLICATE_TITLE = "A simulation with this title already exists in this module";

// ----- Visibility -----

/**
 * The simulation in the URL, if this user may see it: it must pass the module
 * visibility rules itself, and (except for super admins) its learning module
 * must be visible too. Anything else is 404.
 */
export const findVisibleSimulation = async (user, simulationId) => {
  const simulation = await Simulation.findOne({ $and: [{ _id: simulationId }, moduleVisibilityFilter(user)] });
  if (!simulation) throw ApiError.notFound("Simulation not found");
  if (user.role !== ROLES.SUPER_ADMIN) {
    const moduleVisible = await LearningModule.exists({
      $and: [{ _id: simulation.learningModule }, moduleVisibilityFilter(user)],
    });
    if (!moduleVisible) throw ApiError.notFound("Simulation not found");
  }
  return simulation;
};

export const listSimulations = async (user, { page, limit, search, module, scope, status }) => {
  const conditions = [moduleVisibilityFilter(user)];
  if (user.role !== ROLES.SUPER_ADMIN) conditions.push({ learningModule: { $in: await visibleModuleIds(user) } });
  if (module) conditions.push({ learningModule: module });
  if (scope) conditions.push({ scope });
  if (status !== "all") conditions.push({ status });
  if (search) conditions.push({ $or: [{ title: containsText(search) }, { description: containsText(search) }] });
  return paginate(Simulation, { $and: conditions }, { page, limit, sort: { title: 1 } });
};

/** { moduleId: title } for showing which module each simulation belongs to. */
export const moduleTitles = async (moduleIds) => {
  const modules = await LearningModule.find({ _id: { $in: moduleIds } }).select("title").lean();
  return Object.fromEntries(modules.map((m) => [String(m._id), m.title]));
};

export const hasRuns = (simulationId) => SimulationRun.exists({ simulation: simulationId });

// ----- Simulations -----

const assertTitleAvailable = async (title, moduleId, excludeId) => {
  const filter = { learningModule: moduleId, titleKey: titleKey(title) };
  if (excludeId) filter._id = { $ne: excludeId };
  if (await Simulation.exists(filter)) throw ApiError.conflict(DUPLICATE_TITLE);
};

const saveSimulation = async (simulation) => {
  try {
    return await simulation.save();
  } catch (error) {
    if (error?.code === 11000) throw ApiError.conflict(DUPLICATE_TITLE);
    throw error;
  }
};

/**
 * Creates a draft simulation in a learning module the user manages. Its owner
 * (scope + institution) is copied from that module, which makes a simulation
 * for another institution, or a global/institution mismatch, impossible.
 */
export const createSimulation = async (user, { learningModule: moduleId, ...fields }) => {
  const module = await LearningModule.findOne({ $and: [{ _id: moduleId }, moduleVisibilityFilter(user)] });
  if (!module) throw ApiError.notFound("Learning module not found");
  if (!canManageModule(user, module)) throw ApiError.forbidden("You can only add simulations to learning modules you manage");

  if (module.scope === SCOPES.INSTITUTION) {
    const institution = await Institution.findById(module.institution).select("isActive").lean();
    if (!institution?.isActive) throw ApiError.conflict("This institution is deactivated. Reactivate it before adding simulations.");
  }

  await assertTitleAvailable(fields.title, module._id);
  const created = await saveSimulation(
    new Simulation({
      ...fields,
      learningModule: module._id,
      scope: module.scope,
      institution: module.institution ?? null,
      status: SIMULATION_STATUSES.DRAFT,
      createdBy: user._id,
      updatedBy: user._id,
    })
  );
  await ensureRevisionSnapshot(ENTITY_TYPES.SIMULATION, created, user, "Initial draft");
  return created;
};

export const updateSimulation = async (simulation, changes, user) => {
  assertNotInReview(simulation, "simulation");
  if (changes.title && titleKey(changes.title) !== simulation.titleKey) {
    await assertTitleAvailable(changes.title, simulation.learningModule, simulation._id);
  }
  simulation.set({ ...changes, updatedBy: user._id });
  const saved = await saveSimulation(simulation);
  return applyContentEdit(ENTITY_TYPES.SIMULATION, saved, user, "Simulation details updated");
};

/**
 * Direct publishing is disabled; content must go through draft -> in_review -> published.
 * Moving back to draft is always allowed: runs already started keep playing
 * their own frozen copy.
 */
export const setSimulationStatus = async (simulation, status, user) => {
  if (status === SIMULATION_STATUSES.PUBLISHED) {
    throw ApiError.conflict("Direct publishing is disabled. Submit this simulation for review and have another admin approve it.");
  }
  return unpublishToDraft(ENTITY_TYPES.SIMULATION, simulation, user);
};

/** Simulations with runs are kept so results stay valid: unpublish them instead. */
export const deleteSimulation = async (simulation) => {
  if (await hasRuns(simulation._id)) {
    throw ApiError.conflict("This simulation has runs and can't be deleted, so learners' results are kept. Unpublish it instead.");
  }
  await Simulation.deleteOne({ _id: simulation._id });
};

/**
 * Choices keep their ID when the editor sends back an ID that one of this
 * simulation's choices already has (from GET /scenes), so a choice keeps one
 * identity across edits. Any other ID is ignored and a fresh one is created:
 * the client can never pick IDs of its own.
 */
const withKeptChoiceIds = (simulation, scenes) => {
  const existing = new Set(simulation.scenes.flatMap((scene) => scene.choices.map((choice) => String(choice._id))));
  return scenes.map((scene) =>
    scene.type === SCENE_TYPES.DECISION
      ? {
          ...scene,
          choices: scene.choices.map(({ id, ...choice }) =>
            id && existing.has(id.toLowerCase()) ? { ...choice, _id: id.toLowerCase() } : choice
          ),
        }
      : scene
  );
};

/**
 * Replaces the whole scenario. Only drafts can be edited, so a published
 * scenario is always one that passed the publish checks. A draft may be saved
 * unfinished; the rules are enforced when publishing.
 */
export const saveScenario = async (simulation, { startScene, scenes }, user) => {
  assertNotInReview(simulation, "simulation");
  if (simulation.status === SIMULATION_STATUSES.PUBLISHED) {
    throw ApiError.conflict("Move this simulation back to draft before changing its scenes");
  }
  simulation.scenes = withKeptChoiceIds(simulation, scenes);
  simulation.startScene = startScene ?? undefined;
  simulation.sceneCount = scenes.length;
  return applyContentEdit(ENTITY_TYPES.SIMULATION, simulation, user, "Scenario updated");
};
