import { z } from "zod";
import { createAccountSchema } from "../users/user.schemas.js";
import { AGE_GROUPS } from "./privacy.constants.js";

export const noticeVersionField = z
  .string({ error: "Privacy notice version is required" })
  .trim()
  .min(1, "Privacy notice version is required")
  .max(40, "Privacy notice version is too long");

/**
 * Public sign-up: the account fields, plus accepting the privacy notice the
 * person was shown and confirming they are 18 or over (PUBLIC_REGISTRATION=adults_only).
 * Unknown fields such as `role` or `institution` are still rejected.
 */
export const registerSchema = createAccountSchema
  .extend({
    acceptPrivacyNotice: z.literal(true, { error: "You must accept the privacy notice to create an account" }),
    privacyNoticeVersion: noticeVersionField,
    confirmAdult: z.literal(true, {
      error: "You must be 18 or older to create your own account. Younger students are added by their school.",
    }),
  })
  .strict();

export const acceptNoticeSchema = z.object({ version: noticeVersionField }).strict();

/** An admin records a student's age group and, if they may be under 18, guardian consent. */
export const studentConsentSchema = z
  .object({
    ageGroup: z.enum([AGE_GROUPS.UNDER_18, AGE_GROUPS.ADULT, AGE_GROUPS.UNKNOWN], { error: "Choose an age group" }),
    guardianConsent: z.boolean({ error: "guardianConsent must be true or false" }).default(false),
    // A pointer to evidence kept elsewhere (e.g. a form number). Not a parent's name or contact details.
    reference: z.string().trim().max(100, "Reference must be at most 100 characters").optional(),
  })
  .strict()
  .refine((data) => !(data.ageGroup === AGE_GROUPS.ADULT && data.guardianConsent), {
    message: "Guardian consent is only recorded for students who may be under 18",
    path: ["guardianConsent"],
  });

/** Deleting personal data is irreversible, so the admin retypes the person's email. */
export const anonymiseSchema = z
  .object({
    confirmEmail: z.string({ error: "Type the person's email to confirm" }).trim().toLowerCase().min(1).max(254),
  })
  .strict();
