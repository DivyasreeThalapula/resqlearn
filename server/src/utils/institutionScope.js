import { ROLES } from "../modules/users/user.roles.js";
import ApiError from "./ApiError.js";

/**
 * Institution-level data isolation helpers.
 *
 * Rule: the institution a user may access always comes from their own
 * account (req.user, loaded from the database) — never from IDs, query
 * strings or bodies sent by the browser. Super admins are platform-wide.
 */

const isPlatformAdmin = (user) => user?.role === ROLES.SUPER_ADMIN;

/** Returns the Mongo filter that limits a query to the user's institution. */
export const institutionFilter = (user) => {
  if (isPlatformAdmin(user)) return {};
  if (!user?.institution) {
    throw ApiError.forbidden("Your account is not linked to an institution yet");
  }
  return { institution: user.institution };
};

/**
 * Adds the institution restriction to any query filter. The user's own
 * institution always wins over an `institution` value already in `filter`.
 *
 *   Lesson.findOne(scopeToInstitution(req.user, { _id: req.params.id }))
 *
 * A document from another institution simply isn't found (404), so changing
 * an ID in the URL can neither read it nor reveal that it exists.
 */
export const scopeToInstitution = (user, filter = {}) => ({
  ...filter,
  ...institutionFilter(user),
});

/** True if the user may access data that belongs to `institutionId`. */
export const canAccessInstitution = (user, institutionId) => {
  if (isPlatformAdmin(user)) return true;
  if (!user?.institution || !institutionId) return false;
  return String(user.institution) === String(institutionId);
};

/** Throws 404 (not 403) so other institutions' records are not revealed. */
export const assertInstitutionAccess = (user, institutionId) => {
  if (!canAccessInstitution(user, institutionId)) {
    throw ApiError.notFound();
  }
};
