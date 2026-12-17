import { ROLES } from "../users/user.roles.js";
import { toPublicUser } from "../users/user.serializer.js";
import { createUserAccount, findInstitutionMember, listUsers, updateUserAccount } from "../users/user.service.js";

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

export const createMember = (role) => async (req, res) => {
  const user = await createUserAccount({ ...req.body, role, institution: req.institution._id });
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
