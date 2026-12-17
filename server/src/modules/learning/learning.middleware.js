import Institution from "../institutions/institution.model.js";
import { INACTIVE_INSTITUTION_MESSAGE } from "../institutions/institution.constants.js";
import { ROLES } from "../users/user.roles.js";
import ApiError from "../../utils/ApiError.js";
import { canManageModule, isLearner, moduleVisibilityFilter } from "./learning.access.js";
import LearningModule from "./learningModule.model.js";

/**
 * Applies the Phase 2 rule to learning: users of a deactivated (or deleted)
 * institution are refused (403). Users without an institution (public
 * sign-ups) may continue and will only ever see global modules.
 */
export const requireLearningAccess = async (req, res, next) => {
  if (req.user.role === ROLES.SUPER_ADMIN || !req.user.institution) return next();
  const institution = await Institution.findById(req.user.institution).select("isActive").lean();
  if (!institution?.isActive) throw ApiError.forbidden(INACTIVE_INSTITUTION_MESSAGE);
  next();
};

/**
 * Loads the module in the URL, but only if this user may see it. Anything
 * else (another institution's module, someone else's draft, a deleted or
 * made-up ID) answers 404, so changing IDs reveals nothing.
 */
export const loadVisibleModule = async (req, res, next) => {
  const module = await LearningModule.findOne({
    $and: [{ _id: req.validated.params.id }, moduleVisibilityFilter(req.user)],
  });
  if (!module) throw ApiError.notFound("Module not found");
  req.module = module;
  next();
};

/** Only the module's managers may change it or its lessons (403 for everyone else who can see it). */
export const requireModuleManager = (req, res, next) => {
  if (!canManageModule(req.user, req.module)) {
    throw ApiError.forbidden("You don't have permission to change this module");
  }
  next();
};

export const requireLearner = (req, res, next) => {
  if (!isLearner(req.user)) throw ApiError.forbidden("Progress is tracked for students and teachers");
  next();
};
