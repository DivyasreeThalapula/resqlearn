import { ROLES } from "../users/user.roles.js";
import { toPublicUser } from "../users/user.serializer.js";
import { createUserAccount, findInstitutionMember, listUsers, updateUserAccount } from "../users/user.service.js";
import { resetMemberPassword } from "../auth/account.service.js";

const LABELS = {
  [ROLES.INSTITUTION_ADMIN]: "Institution admin",
  [ROLES.TEACHER]: "Teacher",
  [ROLES.STUDENT]: "Student",
};

/*
 * Handlers for /api/institutions/:id/{admins|teachers|students}. Each is built
 * for one fixed role, so the role always comes from the route, and the
 * institution always comes from req.institution (checked by
 * loadAccessibleInstitution), never from the request body or query.
 */

/** Loads the member named in the URL, in this institution and with this role, or throws 404. */
export const findMember = (role) => (req) =>
  findInstitutionMember(req.institution._id, role, req.validated.params.userId);

export const createMember = (role) => async (req, res) => {
  // An admin chose this password, so the member must replace it at first login.
  const user = await createUserAccount({
    ...req.body,
    role,
    institution: req.institution._id,
    mustChangePassword: true,
  });
  res.status(201).json({ success: true, message: `${LABELS[role]} added`, user: toPublicUser(user) });
};

export const listMembers = (role) => async (req, res) => {
  const { items, pagination } = await listUsers(req.validated.query, { role, institution: req.institution._id });
  res.status(200).json({ success: true, users: items.map(toPublicUser), pagination });
};

export const updateMember = (role) => async (req, res) => {
  const user = await findInstitutionMember(req.institution._id, role, req.validated.params.userId);
  const updated = await updateUserAccount(user, req.body);
  res.status(200).json({ success: true, message: `${LABELS[role]} updated`, user: toPublicUser(updated) });
};

export const resetPassword = (role) => async (req, res) => {
  const member = await findInstitutionMember(req.institution._id, role, req.validated.params.userId);
  const { user, temporaryPassword } = await resetMemberPassword(member);
  // The temporary password appears in this one response only: never cache it.
  res.set("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    message: `Password reset for ${user.name}. They must choose a new password when they next log in.`,
    user: toPublicUser(user),
    temporaryPassword,
  });
};
