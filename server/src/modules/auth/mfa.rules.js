import { ROLES } from "../users/user.roles.js";

/** Who may turn on two-step sign-in: administrators. */
export const MFA_ROLES = Object.freeze([ROLES.SUPER_ADMIN, ROLES.INSTITUTION_ADMIN]);

/** Who must have it: super admins, whose accounts control the whole platform. */
export const MFA_REQUIRED_ROLES = Object.freeze([ROLES.SUPER_ADMIN]);

export const canUseMfa = (user) => MFA_ROLES.includes(user?.role);
export const isMfaRequired = (user) => MFA_REQUIRED_ROLES.includes(user?.role);

/** A super admin who hasn't set up two-step sign-in yet can only do that (and the basics). */
export const isMfaSetupRequired = (user) => isMfaRequired(user) && !user?.mfa?.enabled;
