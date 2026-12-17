import User from "../users/user.model.js";
import { PUBLIC_REGISTRATION_ROLE } from "../users/user.roles.js";
import ApiError from "../../utils/ApiError.js";
import { getDummyPasswordHash, hashPassword, verifyPassword } from "../../utils/password.js";

const DUPLICATE_EMAIL_MESSAGE = "An account with this email already exists";

export const registerUser = async ({ name, email, password }) => {
  if (await User.exists({ email })) {
    throw ApiError.conflict(DUPLICATE_EMAIL_MESSAGE);
  }

  try {
    return await User.create({
      name,
      email,
      password: await hashPassword(password),
      // Set on the server, never taken from the request.
      role: PUBLIC_REGISTRATION_ROLE,
    });
  } catch (error) {
    // Two simultaneous sign-ups with the same email: the unique index wins.
    if (error?.code === 11000) throw ApiError.conflict(DUPLICATE_EMAIL_MESSAGE);
    throw error;
  }
};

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
