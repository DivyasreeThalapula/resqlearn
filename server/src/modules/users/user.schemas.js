import { z } from "zod";
import { MAX_PASSWORD_BYTES, passwordByteLength } from "../../utils/password.js";
import { objectIdSchema, paginationQuerySchema, searchField, statusFilterField } from "../../utils/queryParams.js";
import { ALL_ROLES } from "./user.roles.js";

export const nameField = z
  .string({ error: "Name is required" })
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(80, "Name must be at most 80 characters");

export const emailField = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .email("Enter a valid email address");

// bcrypt only uses the first 72 BYTES of a password, so longer ones are rejected
// (measured in UTF-8 bytes: emoji and many non-English letters take 2-4 bytes each).
export const newPasswordField = z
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
// Used by public registration and by admins adding users; the role and
// institution are always decided by the server.
export const createAccountSchema = z
  .object({ name: nameField, email: emailField, password: newPasswordField })
  .strict();

const hasAtLeastOneField = (data) => Object.keys(data).length > 0;
const NOTHING_TO_UPDATE = { message: "Provide at least one field to update" };

/** What an admin may change on a teacher, student or institution admin. Never role or institution. */
export const updateAccountSchema = z
  .object({
    name: nameField.optional(),
    email: emailField.optional(),
    isActive: z.boolean({ error: "isActive must be true or false" }).optional(),
  })
  .strict()
  .refine(hasAtLeastOneField, NOTHING_TO_UPDATE);

export const memberParamsSchema = z.object({ id: objectIdSchema, userId: objectIdSchema });

export const listMembersQuerySchema = paginationQuerySchema
  .extend({ search: searchField, status: statusFilterField })
  .strict();

/** Super admin's cross-institution user list. */
export const listUsersQuerySchema = listMembersQuerySchema.extend({
  role: z.enum(ALL_ROLES, { error: "Unknown role" }).optional(),
  institution: objectIdSchema.optional(),
});
