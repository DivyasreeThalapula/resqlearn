import { ROLES } from "../users/user.roles.js";

/*
 * Simulations follow the learning-module rules exactly (same scope /
 * institution / status fields), so the shared helpers are reused:
 *   - moduleVisibilityFilter(user)     → which simulations a user may see
 *   - canManageModule(user, simulation) → who may change one
 * In addition, learners only see a simulation when its learning module is visible too.
 *
 * Runs (results) are private, exactly like quiz attempts:
 *   student / teacher  → only their own runs
 *   institution admin  → runs made by members of their institution
 *   super admin        → all runs
 */
export const runAccessFilter = (user) => {
  if (user.role === ROLES.SUPER_ADMIN) return {};
  if (user.role === ROLES.INSTITUTION_ADMIN) return { institution: user.institution };
  return { user: user._id };
};
