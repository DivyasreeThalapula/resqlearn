import { randomInt } from "node:crypto";
import User from "../users/user.model.js";
import { ROLES } from "../users/user.roles.js";
import ApiError from "../../utils/ApiError.js";
import { hashPassword, verifyPassword } from "../../utils/password.js";

/*
 * Password changes, resets and "sign out everywhere". Every one of them raises
 * the user's `tokenVersion`, which ends all sessions signed with the old
 * version (see middleware/authenticate.js). Updates use $inc so two requests
 * at the same moment can never reuse a version.
 */

// No look-alike characters (0/O, 1/l/I), so a password read aloud or copied by
// hand is typed correctly.
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz";
const DIGITS = "23456789";
export const TEMPORARY_PASSWORD_LENGTH = 12;

const pick = (chars) => chars[randomInt(chars.length)];

/**
 * A random temporary password from a cryptographically secure source. It
 * always meets the password rules (at least one letter and one number).
 */
export const generateTemporaryPassword = (length = TEMPORARY_PASSWORD_LENGTH) => {
  const all = LETTERS + DIGITS;
  const chars = [pick(LETTERS), pick(DIGITS)];
  while (chars.length < length) chars.push(pick(all));
  // Fisher-Yates shuffle so the guaranteed letter and digit aren't always first.
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
};

const INCORRECT_CURRENT_PASSWORD = "Current password is incorrect";

/** Sets a new password hash and ends every existing session. Returns the updated user. */
const replacePassword = async (userId, newPassword, { mustChangePassword }) => {
  const password = await hashPassword(newPassword);
  return User.findByIdAndUpdate(
    userId,
    { $set: { password, mustChangePassword }, $inc: { tokenVersion: 1 } },
    { new: true }
  );
};

/** A signed-in user changes their own password after proving they know the current one. */
export const changeOwnPassword = async (user, { currentPassword, newPassword }) => {
  const stored = await User.findById(user._id).select("+password");
  if (!stored || !(await verifyPassword(currentPassword, stored.password))) {
    throw ApiError.badRequest(INCORRECT_CURRENT_PASSWORD, [
      { field: "currentPassword", message: INCORRECT_CURRENT_PASSWORD },
    ]);
  }
  return replacePassword(user._id, newPassword, { mustChangePassword: false });
};

/** Ends every session of this user. The caller renews the current one. */
export const revokeAllSessions = (user) =>
  User.findByIdAndUpdate(user._id, { $inc: { tokenVersion: 1 } }, { new: true });

/**
 * An admin resets a member's password. Returns the temporary password exactly
 * once; it is never stored in plain text or logged. The member must choose
 * their own password at their next login.
 */
export const resetMemberPassword = async (member) => {
  const temporaryPassword = generateTemporaryPassword();
  const user = await replacePassword(member._id, temporaryPassword, { mustChangePassword: true });
  return { user, temporaryPassword };
};

/** Used by scripts/resetSuperAdminPassword.js. Only super admin accounts can be reset this way. */
export const resetSuperAdminPassword = async ({ email, newPassword }) => {
  const user = await User.findOne({ email, role: ROLES.SUPER_ADMIN });
  if (!user) throw new Error("No super admin account has that email address.");
  return replacePassword(user._id, newPassword, { mustChangePassword: false });
};
