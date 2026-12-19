import Institution from "./institution.model.js";
import User from "../users/user.model.js";
import { ALL_ROLES, ROLES } from "../users/user.roles.js";
import { assertEmailAvailable, createUserAccount } from "../users/user.service.js";
import ApiError from "../../utils/ApiError.js";
import { paginate } from "../../utils/pagination.js";
import { containsText, statusFilter } from "../../utils/queryParams.js";
import { supportsTransactions, withTransaction } from "../../utils/transaction.js";
import { logger } from "../../config/logger.js";

const DUPLICATE_CODE_MESSAGE = "An institution with this code already exists";

const assertCodeAvailable = async (code, { excludeId } = {}) => {
  const filter = excludeId ? { code, _id: { $ne: excludeId } } : { code };
  if (await Institution.exists(filter)) throw ApiError.conflict(DUPLICATE_CODE_MESSAGE);
};

const rethrowDuplicate = (error) => {
  if (error?.code === 11000 && error.keyPattern?.code) throw ApiError.conflict(DUPLICATE_CODE_MESSAGE);
  throw error;
};

const insertInstitution = async (fields, createdBy, session) => {
  try {
    const [institution] = await Institution.create([{ ...fields, createdBy }], { session });
    return institution;
  } catch (error) {
    return rethrowDuplicate(error);
  }
};

const insertAdmin = (admin, institution, session) =>
  createUserAccount(
    // A super admin chose this password, so the new admin must replace it at first login.
    { ...admin, role: ROLES.INSTITUTION_ADMIN, institution: institution._id, mustChangePassword: true },
    { session }
  );

/**
 * Creates an institution and, optionally, its first administrator.
 *
 * Both are saved in one MongoDB transaction, so it is impossible to end up
 * with an institution whose admin failed to save (or the reverse). If the
 * database can't do transactions (a standalone local MongoDB), it saves them
 * one after the other and deletes the new institution if the admin can't be
 * created.
 *
 * Support is checked up front rather than by trying a transaction and reading
 * the error: on a standalone server the driver replaces the server's error
 * with a generic "does not support retryable writes" error, so error-based
 * detection is unreliable.
 */
export const createInstitution = async ({ admin, ...fields }, actor) => {
  // Fail fast with a clear 409 before writing anything.
  await assertCodeAvailable(fields.code);
  if (!admin) return { institution: await insertInstitution(fields, actor._id) };
  await assertEmailAvailable(admin.email);

  const createBoth = async (session) => {
    const institution = await insertInstitution(fields, actor._id, session);
    const adminUser = await insertAdmin(admin, institution, session);
    return { institution, admin: adminUser };
  };

  if (await supportsTransactions()) return withTransaction(createBoth);

  logger.warn("MongoDB transactions unavailable; creating institution and admin with rollback on failure");
  const institution = await insertInstitution(fields, actor._id);
  try {
    return { institution, admin: await insertAdmin(admin, institution) };
  } catch (adminError) {
    await Institution.deleteOne({ _id: institution._id }); // undo, so nothing is left half-created
    throw adminError;
  }
};

export const listInstitutions = ({ page, limit, search, type, status }) => {
  const filter = { ...statusFilter(status) };
  if (type) filter.institutionType = type;
  if (search) filter.$or = [{ name: containsText(search) }, { code: containsText(search) }];
  return paginate(Institution, filter, { page, limit, sort: { name: 1 } });
};

/**
 * Applies already-validated changes. `null` clears an optional field; address
 * fields are merged one by one so sending { city } keeps the street.
 */
export const updateInstitution = async (institution, { address, ...changes }) => {
  if (changes.code && changes.code !== institution.code) {
    await assertCodeAvailable(changes.code, { excludeId: institution._id });
  }
  institution.set(changes);
  for (const [field, value] of Object.entries(address ?? {})) {
    if (value !== undefined) institution.set(`address.${field}`, value ?? undefined);
  }
  try {
    return await institution.save();
  } catch (error) {
    return rethrowDuplicate(error);
  }
};

export const setInstitutionStatus = (institution, isActive) => {
  institution.isActive = isActive;
  return institution.save();
};

const emptyCounts = () => ({ total: 0, active: 0, inactive: 0 });

const addCount = (counts, isActive, count) => {
  counts.total += count;
  counts[isActive ? "active" : "inactive"] += count;
};

/** Platform-wide numbers for the super admin overview. */
export const getPlatformStats = async () => {
  const [institutionGroups, userGroups] = await Promise.all([
    Institution.aggregate([{ $group: { _id: "$isActive", count: { $sum: 1 } } }]),
    // Accounts whose personal data was deleted are no longer counted as users.
    User.aggregate([
      { $match: { anonymisedAt: null } },
      { $group: { _id: { role: "$role", isActive: "$isActive" }, count: { $sum: 1 } } },
    ]),
  ]);

  const institutions = emptyCounts();
  for (const { _id: isActive, count } of institutionGroups) addCount(institutions, isActive, count);

  const users = { ...emptyCounts(), byRole: Object.fromEntries(ALL_ROLES.map((role) => [role, 0])) };
  for (const { _id, count } of userGroups) {
    addCount(users, _id.isActive, count);
    users.byRole[_id.role] = (users.byRole[_id.role] ?? 0) + count;
  }

  return { institutions, users };
};

/** User numbers for one institution, by role and status. */
export const getInstitutionStats = async (institutionId) => {
  const groups = await User.aggregate([
    { $match: { institution: institutionId, anonymisedAt: null } },
    { $group: { _id: { role: "$role", isActive: "$isActive" }, count: { $sum: 1 } } },
  ]);

  const stats = { institutionAdmins: emptyCounts(), teachers: emptyCounts(), students: emptyCounts() };
  const keyForRole = {
    [ROLES.INSTITUTION_ADMIN]: "institutionAdmins",
    [ROLES.TEACHER]: "teachers",
    [ROLES.STUDENT]: "students",
  };
  for (const { _id, count } of groups) {
    const key = keyForRole[_id.role];
    if (key) addCount(stats[key], _id.isActive, count);
  }
  return stats;
};
