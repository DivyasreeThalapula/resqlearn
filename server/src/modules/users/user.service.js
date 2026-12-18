import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
import { hashPassword } from "../../utils/password.js";
import { paginate } from "../../utils/pagination.js";
import { containsText, statusFilter } from "../../utils/queryParams.js";
import User from "./user.model.js";

export const DUPLICATE_EMAIL_MESSAGE = "An account with this email already exists";

/** Returns the user if the ID is valid and the account is active, else null. */
export const findActiveUserById = async (id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  const user = await User.findById(id);
  return user?.isActive ? user : null;
};

/** Throws 409 if another account already uses this email. */
export const assertEmailAvailable = async (email, { excludeUserId, session } = {}) => {
  const filter = excludeUserId ? { email, _id: { $ne: excludeUserId } } : { email };
  if (await User.exists(filter).session(session ?? null)) {
    throw ApiError.conflict(DUPLICATE_EMAIL_MESSAGE);
  }
};

/**
 * The single place where accounts are created. `role` and `institution`
 * always come from server code, never from the request body. Pass a
 * `session` to make the write part of a transaction.
 */
export const createUserAccount = async (
  { name, email, password, role, institution = null, mustChangePassword = false },
  { session } = {}
) => {
  await assertEmailAvailable(email, { session });
  const passwordHash = await hashPassword(password);

  try {
    const [user] = await User.create(
      [{ name, email, password: passwordHash, role, institution, mustChangePassword }],
      { session }
    );
    return user;
  } catch (error) {
    // Two simultaneous requests with the same email: the unique index wins.
    if (error?.code === 11000) throw ApiError.conflict(DUPLICATE_EMAIL_MESSAGE);
    throw error;
  }
};

/** Applies allowed changes ({ name, email, isActive }) to a loaded user. */
export const updateUserAccount = async (user, changes) => {
  if (changes.email && changes.email !== user.email) {
    await assertEmailAvailable(changes.email, { excludeUserId: user._id });
  }
  user.set(changes);
  try {
    return await user.save();
  } catch (error) {
    if (error?.code === 11000) throw ApiError.conflict(DUPLICATE_EMAIL_MESSAGE);
    throw error;
  }
};

/** Paginated user search. `scope` holds the filters the server decided (role, institution). */
export const listUsers = ({ page, limit, search, status }, scope = {}) => {
  const filter = { ...scope, ...statusFilter(status) };
  if (search) filter.$or = [{ name: containsText(search) }, { email: containsText(search) }];
  return paginate(User, filter, { page, limit, sort: { name: 1 } });
};

/** Finds a user with the given role inside an institution, or throws 404. */
export const findInstitutionMember = async (institutionId, role, userId) => {
  const user = await User.findOne({ _id: userId, institution: institutionId, role });
  if (!user) throw ApiError.notFound("User not found");
  return user;
};
