import mongoose from "mongoose";
import User from "./user.model.js";

/** Returns the user if the ID is valid and the account is active, else null. */
export const findActiveUserById = async (id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  const user = await User.findById(id);
  return user?.isActive ? user : null;
};
