import Institution from "../institutions/institution.model.js";
import { languageFilter } from "../../config/languages.js";
import { ROLES } from "../users/user.roles.js";
import { deleteModuleProgress } from "../progress/progress.service.js";
import ApiError from "../../utils/ApiError.js";
import { paginate } from "../../utils/pagination.js";
import { containsText } from "../../utils/queryParams.js";
import { ENTITY_TYPES } from "../review/review.constants.js";
import { applyContentEdit, assertNotInReview, ensureRevisionSnapshot, unpublishToDraft } from "../review/review.service.js";
import { moduleVisibilityFilter } from "./learning.access.js";
import { MODULE_STATUSES, SCOPES, titleKey } from "./learning.constants.js";
import LearningModule from "./learningModule.model.js";
import Lesson from "./lesson.model.js";
import Quiz from "../quizzes/quiz.model.js";
import Simulation from "../simulations/simulation.model.js";

const DUPLICATE_TITLE = "A module with this title already exists for the same audience";

const assertTitleAvailable = async (title, institution, excludeId) => {
  const filter = { institution: institution ?? null, titleKey: titleKey(title) };
  if (excludeId) filter._id = { $ne: excludeId };
  if (await LearningModule.exists(filter)) throw ApiError.conflict(DUPLICATE_TITLE);
};

const saveModule = async (module) => {
  try {
    return await module.save();
  } catch (error) {
    if (error?.code === 11000) throw ApiError.conflict(DUPLICATE_TITLE);
    throw error;
  }
};

/** Lesson counts for a set of modules, as { moduleId: count }. */
export const countLessons = async (moduleIds) => {
  const groups = await Lesson.aggregate([
    { $match: { module: { $in: moduleIds } } },
    { $group: { _id: "$module", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(groups.map(({ _id, count }) => [String(_id), count]));
};

export const listModules = async (user, { page, limit, search, category, difficulty, scope, status, institution, language }) => {
  // Extra filters can only narrow what the visibility filter already allows.
  const conditions = [moduleVisibilityFilter(user)];
  if (category) conditions.push({ category });
  if (difficulty) conditions.push({ difficulty });
  if (scope) conditions.push({ scope });
  if (status !== "all") conditions.push({ status });
  if (institution) conditions.push({ institution });
  if (language) conditions.push(languageFilter(language));
  if (search) conditions.push({ $or: [{ title: containsText(search) }, { description: containsText(search) }] });

  return paginate(LearningModule, { $and: conditions }, { page, limit, sort: { title: 1 } });
};

/** IDs of every module the user can currently see (for progress lists). */
export const visibleModuleIds = (user) => LearningModule.find(moduleVisibilityFilter(user)).distinct("_id");

/**
 * Creates a module. The owner is decided here:
 * - institution admins: always their own institution;
 * - super admins: global, or the institution they chose (which must exist and be active).
 */
export const createModule = async (user, { scope, institution, learningObjectives, ...fields }) => {
  let owner;
  if (user.role === ROLES.SUPER_ADMIN) {
    owner = { scope, institution: scope === SCOPES.INSTITUTION ? institution : null };
    if (owner.institution) {
      const target = await Institution.findById(owner.institution).select("isActive").lean();
      if (!target) throw ApiError.notFound("Institution not found");
      if (!target.isActive) throw ApiError.conflict("This institution is deactivated. Reactivate it before adding modules.");
    }
  } else {
    owner = { scope: SCOPES.INSTITUTION, institution: user.institution };
  }

  await assertTitleAvailable(fields.title, owner.institution);
  const created = await saveModule(
    new LearningModule({
      ...fields,
      ...owner,
      learningObjectives: learningObjectives ?? [],
      status: MODULE_STATUSES.DRAFT,
      createdBy: user._id,
      updatedBy: user._id,
    })
  );
  await ensureRevisionSnapshot(ENTITY_TYPES.MODULE, created, user, "Initial draft");
  return created;
};

export const updateModule = async (module, changes, user) => {
  assertNotInReview(module, "module");
  if (changes.title && titleKey(changes.title) !== module.titleKey) {
    await assertTitleAvailable(changes.title, module.institution, module._id);
  }
  module.set({ ...changes, updatedBy: user._id });
  const saved = await saveModule(module);
  return applyContentEdit(ENTITY_TYPES.MODULE, saved, user, "Module details updated");
};

export const setModuleStatus = async (module, status, user) => {
  if (status === MODULE_STATUSES.PUBLISHED) {
    throw ApiError.conflict("Direct publishing is disabled. Submit this module for review and have another admin approve it.");
  }
  return unpublishToDraft(ENTITY_TYPES.MODULE, module, user);
};

/**
 * Refused while the module has quizzes or simulations. Otherwise deletes the module first,
 * so its lessons immediately become unreachable (every lesson and progress
 * route goes through the module), then cleans up.
 */
export const deleteModule = async (module) => {
  // Quizzes (and their learners' results) are never deleted as a side effect.
  if (await Quiz.exists({ learningModule: module._id })) {
    throw ApiError.conflict("This module has quizzes. Delete its quizzes first; quizzes that learners have attempted can't be deleted, so unpublish the module instead.");
  }
  // Simulations (and their learners' runs) likewise: deleting the module would
  // leave them attached to nothing and hide them from learners and admins.
  if (await Simulation.exists({ learningModule: module._id })) {
    throw ApiError.conflict("This module has simulations. Delete its simulations first; simulations that learners have run can't be deleted, so unpublish the module instead.");
  }
  await LearningModule.deleteOne({ _id: module._id });
  await Promise.all([Lesson.deleteMany({ module: module._id }), deleteModuleProgress(module._id)]);
};
