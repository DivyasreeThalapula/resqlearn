import { ROLES } from "../users/user.roles.js";
import ApiError from "../../utils/ApiError.js";
import { canAccessInstitution } from "../../utils/institutionScope.js";
import Institution from "./institution.model.js";
import { INACTIVE_INSTITUTION_MESSAGE } from "./institution.constants.js";

/**
 * For every /api/institutions/:id/... route. Use after authenticate,
 * authorize and validateParams(idParamsSchema).
 *
 * - Super admins may open any institution.
 * - Everyone else may only open their own: the ID in the URL is compared with
 *   the institution stored on their account (loaded from the database).
 *   Another institution answers 404, so its existence isn't revealed.
 * - Non-super-admins can't use a deactivated institution at all (403).
 *
 * The loaded institution is available as req.institution.
 */
export const loadAccessibleInstitution = async (req, res, next) => {
  const { id } = req.validated.params;
  if (!canAccessInstitution(req.user, id)) throw ApiError.notFound("Institution not found");

  const institution = await Institution.findById(id);
  if (!institution) throw ApiError.notFound("Institution not found");

  if (!institution.isActive && req.user.role !== ROLES.SUPER_ADMIN) {
    throw ApiError.forbidden(INACTIVE_INSTITUTION_MESSAGE);
  }

  req.institution = institution;
  next();
};

/** Blocks adding people to a deactivated institution, even for super admins. */
export const requireActiveInstitution = (req, res, next) => {
  if (!req.institution.isActive) {
    throw ApiError.conflict("This institution is deactivated. Reactivate it before adding users.");
  }
  next();
};
