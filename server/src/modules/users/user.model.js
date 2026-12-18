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
    // Raised whenever every existing session must end (password change, admin
    // reset, "sign out of all devices"). Login tokens carry the version they were
    // issued with; a token whose version no longer matches is rejected.
    tokenVersion: { type: Number, default: 0, min: 0 },
    // Set when an admin chooses the password (new member or reset). The user must
    // choose their own password before they can use anything else.
    mustChangePassword: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    // Safety net: even if a full document is ever sent with res.json(user),
    // the password hash and internal fields are stripped.
    toJSON: {
      transform: (doc, ret) => {
        delete ret.password;
        delete ret.tokenVersion; // internal session counter, never sent to clients
        delete ret.__v;
        return ret;
      },
    },
  }
);

const User = mongoose.models.User ?? mongoose.model("User", userSchema);

export default User;
