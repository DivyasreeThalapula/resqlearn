import { DEFAULT_LANGUAGE } from "../../config/languages.js";
import { canUseMfa, isMfaRequired, isMfaSetupRequired } from "../auth/mfa.rules.js";
import { toPublicPrivacy } from "../privacy/privacy.rules.js";

/**
 * The only user fields ever sent to the browser. Using an explicit allow-list
 * means a new sensitive field can never leak by accident.
 */
export const toPublicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  // Works whether `institution` is an ObjectId or (later) a populated document.
  institution: user.institution ? String(user.institution._id ?? user.institution) : null,
  isActive: user.isActive,
  mustChangePassword: Boolean(user.mustChangePassword),
  privacy: toPublicPrivacy(user),
  // Account security: never secrets, only what the interface needs to show.
  security: {
    emailVerified: Boolean(user.emailVerifiedAt),
    emailVerificationPending: Boolean(user.emailVerificationRequired) && !user.emailVerifiedAt,
    mfaAvailable: canUseMfa(user),
    mfaRequired: isMfaRequired(user),
    mfaEnabled: Boolean(user.mfa?.enabled),
    mfaSetupRequired: isMfaSetupRequired(user),
  },
  preferences: {
    language: user.preferences?.language ?? DEFAULT_LANGUAGE,
    dataSaver: Boolean(user.preferences?.dataSaver),
  },
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});
