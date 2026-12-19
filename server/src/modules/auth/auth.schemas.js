import { z } from "zod";
import { emailField, newPasswordField } from "../users/user.schemas.js";

// Public sign-up: name, email, password, accepting the privacy notice and
// confirming age (see privacy.schemas.js). Unknown fields such as `role`,
// `institution` or `isActive` are rejected.
export { registerSchema } from "../privacy/privacy.schemas.js";

export const loginSchema = z
  .object({
    email: emailField,
    password: z.string({ error: "Password is required" }).min(1, "Password is required").max(200),
  })
  .strict();

/** Changing your own password: the current one proves it's really you. */
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: "Current password is required" })
      .min(1, "Current password is required")
      .max(200),
    newPassword: newPasswordField,
  })
  .strict()
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from your current password",
    path: ["newPassword"],
  });
