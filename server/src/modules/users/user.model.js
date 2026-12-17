import mongoose from "mongoose";
import { ALL_ROLES, PUBLIC_REGISTRATION_ROLE } from "./user.roles.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    // Always a bcrypt hash. `select: false` keeps it out of every query
    // unless explicitly requested with .select("+password").
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ALL_ROLES, default: PUBLIC_REGISTRATION_ROLE, required: true },
    // Optional for now; becomes the basis of institution-level data isolation.
    institution: { type: mongoose.Schema.Types.ObjectId, ref: "Institution", default: null, index: true },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    // Safety net: even if a full document is ever sent with res.json(user),
    // the password hash and internal fields are stripped.
    toJSON: {
      transform: (doc, ret) => {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const User = mongoose.models.User ?? mongoose.model("User", userSchema);

export default User;
