import { ALL_ROLES } from "../modules/users/user.roles.js";
import ApiError from "../utils/ApiError.js";

/**
 * Allows the request only if the logged-in user has one of the given roles.
 * Use after `authenticate`:
 *
 *   router.get("/reports", authenticate, authorize(ROLES.TEACHER, ROLES.INSTITUTION_ADMIN), handler)
 */
const authorize = (...allowedRoles) => {
  const unknown = allowedRoles.filter((role) => !ALL_ROLES.includes(role));
  if (allowedRoles.length === 0 || unknown.length > 0) {
    // A programming mistake, caught when the route is defined rather than at request time.
    throw new Error(`authorize() needs valid roles; got: ${allowedRoles.join(", ") || "none"}`);
  }

  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized("Please log in to continue"));
    if (!allowedRoles.includes(req.user.role)) return next(ApiError.forbidden());
    next();
  };
};

export default authorize;
