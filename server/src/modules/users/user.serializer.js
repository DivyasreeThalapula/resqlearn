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
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});
