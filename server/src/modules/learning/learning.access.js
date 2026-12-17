import { ROLES } from "../users/user.roles.js";
import { MODULE_STATUSES, SCOPES } from "./learning.constants.js";

/*
 * Who can see and who can change learning modules. Everything is derived
 * from the logged-in user loaded from the database, never from the request.
 *
 *                     | global modules        | institution modules
 *   super admin       | see all, manage all   | see all, manage all
 *   institution admin | see published         | see + manage own institution's (drafts too)
 *   teacher / student | see published         | see published from own institution
 */

const { PUBLISHED } = MODULE_STATUSES;

/** MongoDB filter of the modules this user may see. Always combine it with $and. */
export const moduleVisibilityFilter = (user) => {
  if (user.role === ROLES.SUPER_ADMIN) return {};

  const ownInstitution = user.institution ? [{ scope: SCOPES.INSTITUTION, institution: user.institution }] : [];

  if (user.role === ROLES.INSTITUTION_ADMIN) {
    return { $or: [{ scope: SCOPES.GLOBAL, status: PUBLISHED }, ...ownInstitution] };
  }

  // Teachers and students: published only.
  return { status: PUBLISHED, $or: [{ scope: SCOPES.GLOBAL }, ...ownInstitution] };
};

/** True if the user may edit, publish, delete and manage lessons of this module. */
export const canManageModule = (user, module) => {
  if (user.role === ROLES.SUPER_ADMIN) return true;
  return (
    user.role === ROLES.INSTITUTION_ADMIN &&
    module.scope === SCOPES.INSTITUTION &&
    module.institution != null &&
    user.institution != null &&
    String(module.institution) === String(user.institution)
  );
};

/** Progress is tracked for the people who learn: students and teachers. */
export const isLearner = (user) => user.role === ROLES.STUDENT || user.role === ROLES.TEACHER;
