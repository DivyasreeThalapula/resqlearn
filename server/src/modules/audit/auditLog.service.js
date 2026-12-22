import { paginate } from "../../utils/pagination.js";
import { ROLES } from "../users/user.roles.js";
import AuditLog from "./auditLog.model.js";

const REDACTED_KEYS = new Set([
  "password",
  "passwordHash",
  "token",
  "refreshToken",
  "accessToken",
  "cookie",
  "authorization",
  "resetToken",
  "tempPassword",
]);

const sanitizeMetadata = (input = {}) => {
  if (!input || typeof input !== "object") return {};
  const entries = Object.entries(input).filter(([key]) => !REDACTED_KEYS.has(key.toLowerCase()));
  return Object.fromEntries(entries);
};

export const recordAuditLog = async ({
  actor,
  institution = null,
  action,
  resourceType,
  resourceId,
  metadata = {},
}) => {
  if (!actor?._id) return null;
  return AuditLog.create({
    actor: actor._id,
    actorRole: actor.role,
    institution: institution ?? actor.institution ?? null,
    action,
    resourceType,
    resourceId: String(resourceId),
    metadata: sanitizeMetadata(metadata),
  });
};

export const listAuditLogs = async (user, { page = 1, limit = 25, action }) => {
  const filter = {
    ...(action ? { action } : {}),
    ...(user.role === ROLES.SUPER_ADMIN ? {} : { institution: user.institution ?? null }),
  };
  return paginate(AuditLog, filter, { page, limit, sort: { createdAt: -1 } });
};
