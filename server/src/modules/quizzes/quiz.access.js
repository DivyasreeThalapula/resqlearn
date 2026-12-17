import { ROLES } from "../users/user.roles.js";

/*
 * Quizzes follow the learning-module rules exactly (they have the same
 * scope / institution / status fields), so the Phase 3 helpers are reused:
 *   - moduleVisibilityFilter(user) → which quizzes a user may see
 *   - canManageModule(user, quiz)  → who may change a quiz
 * In addition, learners only see a quiz when its learning module is visible too.
 *
 * Attempts (results) are private:
 *   student / teacher  → only their own attempts
 *   institution admin  → attempts made by members of their institution
 *   super admin        → all attempts
 */
export const attemptAccessFilter = (user) => {
  if (user.role === ROLES.SUPER_ADMIN) return {};
  if (user.role === ROLES.INSTITUTION_ADMIN) return { institution: user.institution };
  return { user: user._id };
};
