import { z } from "zod";
import { createAccountSchema, emailField } from "../users/user.schemas.js";

// Public sign-up: name, email and password only. Unknown fields such as
// `role`, `institution` or `isActive` are rejected (see createAccountSchema).
export const registerSchema = createAccountSchema;

export const loginSchema = z
  .object({
    email: emailField,
    password: z.string({ error: "Password is required" }).min(1, "Password is required").max(200),
  })
  .strict();
