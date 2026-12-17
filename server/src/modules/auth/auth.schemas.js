import { z } from "zod";
import { MAX_PASSWORD_BYTES, passwordByteLength } from "../../utils/password.js";

const email = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .email("Enter a valid email address");

// bcrypt only uses the first 72 BYTES of a password, so longer ones are rejected
// (measured in UTF-8 bytes: emoji and many non-English letters take 2-4 bytes each).
const newPassword = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  // \p{L} = a letter in any script (English, Hindi, Telugu, Tamil, ...), not only A-Z.
  .regex(/\p{L}/u, "Password must contain at least one letter")
  .regex(/\d/, "Password must contain at least one number")
  .refine(
    (value) => passwordByteLength(value) <= MAX_PASSWORD_BYTES,
    "Password is too long (maximum 72 bytes; emoji and some letters count as 2-4)"
  );

// `.strict()` rejects unknown fields, so a request that tries to set `role`,
// `institution` or `isActive` fails instead of being silently accepted.
export const registerSchema = z
  .object({
    name: z
      .string({ error: "Name is required" })
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(80, "Name must be at most 80 characters"),
    email,
    password: newPassword,
  })
  .strict();

export const loginSchema = z
  .object({
    email,
    password: z.string({ error: "Password is required" }).min(1, "Password is required").max(200),
  })
  .strict();
