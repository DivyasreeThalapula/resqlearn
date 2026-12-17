import Institution from "../modules/institutions/institution.model.js";
import { INACTIVE_INSTITUTION_MESSAGE } from "../modules/institutions/institution.constants.js";
import { ROLES } from "../modules/users/user.roles.js";
import ApiError from "../utils/ApiError.js";
import { institutionFilter } from "../utils/institutionScope.js";

/**
 * For routes that only make sense inside an institution. Use after
 * `authenticate`. Super admins pass. Everyone else must be linked to an
 * institution (403 if not) and that institution must exist and be active
 * (403 if deactivated), so deactivating a school blocks all of its users'
 * institution features at once.
 */
const requireInstitution = async (req, res, next) => {
  if (req.user?.role === ROLES.SUPER_ADMIN) return next();

  institutionFilter(req.user); // throws ApiError.forbidden when not linked

  const institution = await Institution.findById(req.user.institution).select("isActive").lean();
  if (!institution?.isActive) throw ApiError.forbidden(INACTIVE_INSTITUTION_MESSAGE);

  next();
};

export default requireInstitution;
