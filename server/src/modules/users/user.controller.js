import { toPublicUser } from "./user.serializer.js";
import { listUsers } from "./user.service.js";

/** Super admin: users across all institutions, optionally filtered by role or institution. */
export const listAllUsers = async (req, res) => {
  const { role, institution, ...query } = req.validated.query;
  const scope = {};
  if (role) scope.role = role;
  if (institution) scope.institution = institution;

  const { items, pagination } = await listUsers(query, scope);
  res.status(200).json({ success: true, users: items.map(toPublicUser), pagination });
};
