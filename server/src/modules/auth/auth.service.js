import User from "../users/user.model.js";
import { PUBLIC_REGISTRATION_ROLE } from "../users/user.roles.js";
import { createUserAccount } from "../users/user.service.js";
import ApiError from "../../utils/ApiError.js";
import { getDummyPasswordHash, verifyPassword } from "../../utils/password.js";

// Public sign-up always creates a student with no institution. The role is
// set here on the server, never taken from the request.
export const registerUser = ({ name, email, password }) =>
  createUserAccount({ name, email, password, role: PUBLIC_REGISTRATION_ROLE });

export const authenticateUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+password");

  // Always run bcrypt, even for unknown emails, so response time doesn't
  // reveal which emails are registered.
  const passwordMatches = await verifyPassword(
    password,
    user?.password ?? (await getDummyPasswordHash())
  );

  if (!user || !passwordMatches) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  // Only reached with the correct password, so this reveals nothing to guessers.
  if (!user.isActive) {
    throw ApiError.forbidden("This account has been deactivated. Please contact your administrator.");
  }

  return user;
};
