import { toPublicUser } from "../users/user.serializer.js";
import { toPublicInstitution } from "./institution.serializer.js";
import {
  createInstitution,
  getInstitutionStats,
  getPlatformStats,
  listInstitutions,
  setInstitutionStatus,
  updateInstitution,
} from "./institution.service.js";

export const create = async (req, res) => {
  const { institution, admin } = await createInstitution(req.body, req.user);
  res.status(201).json({
    success: true,
    message: admin ? "Institution and administrator created" : "Institution created",
    institution: toPublicInstitution(institution),
    ...(admin && { admin: toPublicUser(admin) }),
  });
};

export const list = async (req, res) => {
  const { items, pagination } = await listInstitutions(req.validated.query);
  res.status(200).json({ success: true, institutions: items.map(toPublicInstitution), pagination });
};

export const getOne = (req, res) => {
  res.status(200).json({ success: true, institution: toPublicInstitution(req.institution) });
};

export const update = async (req, res) => {
  const institution = await updateInstitution(req.institution, req.body);
  res.status(200).json({ success: true, message: "Institution updated", institution: toPublicInstitution(institution) });
};

export const setStatus = async (req, res) => {
  const institution = await setInstitutionStatus(req.institution, req.body.isActive);
  res.status(200).json({
    success: true,
    message: institution.isActive ? "Institution activated" : "Institution deactivated",
    institution: toPublicInstitution(institution),
  });
};

export const platformStats = async (req, res) => {
  res.status(200).json({ success: true, stats: await getPlatformStats() });
};

export const institutionStats = async (req, res) => {
  res.status(200).json({ success: true, stats: await getInstitutionStats(req.institution._id) });
};
