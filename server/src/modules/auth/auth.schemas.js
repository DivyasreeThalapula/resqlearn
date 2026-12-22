import { z } from "zod";
import { LANGUAGE_CODES } from "../../config/languages.js";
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

/** A one-time token from an email link: 32 random bytes, base64url (43 characters). */
export const emailTokenField = z
  .string({ error: "This link is incomplete. Please open it again from the email." })
  .regex(/^[A-Za-z0-9_-]{43}$/, "This link is incomplete. Please open it again from the email.");

export const forgotPasswordSchema = z.object({ email: emailField }).strict();
export const resetPasswordSchema = z.object({ token: emailTokenField, newPassword: newPasswordField }).strict();
export const verifyEmailSchema = z.object({ token: emailTokenField }).strict();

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

// ----- Two-step sign-in -----
const totpCode = z
  .string({ error: "Enter the 6-digit code from your authenticator app" })
  .trim()
  .regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app");

const recoveryCode = z
  .string({ error: "Enter a recovery code" })
  .trim()
  .regex(/^[A-Za-z0-9]{5}-?[A-Za-z0-9]{5}$/, "Recovery codes look like ABCDE-FGHJK");

export const mfaCodeSchema = z.object({ code: totpCode }).strict();

/** The sign-in step: either a code from the app or one recovery code. */
export const mfaChallengeSchema = z
  .object({ code: totpCode.optional(), recoveryCode: recoveryCode.optional() })
  .strict()
  .refine((data) => Boolean(data.code) !== Boolean(data.recoveryCode), {
    message: "Enter either a code from your app or a recovery code",
    path: ["code"],
  });

export const mfaDisableSchema = z
  .object({ password: z.string({ error: "Password is required" }).min(1, "Password is required").max(200), code: totpCode })
  .strict();

/** Interface language and data saver; saved on the account so they follow the learner. */
export const preferencesSchema = z
  .object({
    language: z.enum(LANGUAGE_CODES, { error: "That language isn't available yet" }).optional(),
    dataSaver: z.boolean({ error: "dataSaver must be true or false" }).optional(),
  })
  .strict()
  .refine((data) => data.language !== undefined || data.dataSaver !== undefined, { message: "Nothing to change" });
