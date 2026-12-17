import { institutionFilter } from "../utils/institutionScope.js";

/**
 * For routes that only make sense inside an institution. Rejects (403) users
 * who are not linked to one; super admins pass. Use after `authenticate`.
 */
const requireInstitution = (req, res, next) => {
  institutionFilter(req.user); // throws ApiError.forbidden when not linked
  next();
};

export default requireInstitution;
