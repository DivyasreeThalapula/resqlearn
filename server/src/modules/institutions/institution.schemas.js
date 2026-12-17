import { z } from "zod";
import { createAccountSchema } from "../users/user.schemas.js";
import { paginationQuerySchema, searchField, statusFilterField } from "../../utils/queryParams.js";
import { INSTITUTION_TYPES } from "./institution.constants.js";

const nameField = z
  .string({ error: "Institution name is required" })
  .trim()
  .min(2, "Institution name must be at least 2 characters")
  .max(120, "Institution name must be at most 120 characters")
  .transform((value) => value.replace(/\s+/g, " ")); // collapse repeated spaces

const codeField = z
  .string({ error: "Institution code is required" })
  .trim()
  .toUpperCase()
  .min(3, "Code must be at least 3 characters")
  .max(20, "Code must be at most 20 characters")
  .regex(/^[A-Z0-9-]+$/, "Code can only contain letters, numbers and hyphens");

const typeField = z.enum(INSTITUTION_TYPES, { error: "Institution type must be school or college" });

/**
 * An optional field that can also be cleared: "" or null means "remove it",
 * and leaving it out means "don't change it".
 */
const clearable = (schema) =>
  z
    .union([schema, z.literal(""), z.null()])
    .optional()
    .transform((value) => (value === "" ? null : value));

const contactEmail = z.string().trim().toLowerCase().max(254).email("Enter a valid contact email");
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9 -]{5,18}[0-9]$/, "Enter a valid phone number (digits, spaces, hyphens, optional +)");
const website = z
  .url({
    protocol: /^https?$/,
    hostname: z.regexes.domain,
    error: "Enter a valid website starting with http:// or https://",
  })
  .max(2048, "Website address is too long");
const text = (max, label) => z.string().trim().max(max, `${label} must be at most ${max} characters`);

const addressSchema = z
  .object({
    street: clearable(text(200, "Street")),
    city: clearable(text(100, "City")),
    state: clearable(text(100, "State")),
    postalCode: clearable(text(20, "Postal code")),
    country: clearable(text(100, "Country")),
  })
  .strict();

const contactFields = {
  email: clearable(contactEmail),
  phone: clearable(phone),
  address: addressSchema.optional(),
  website: clearable(website),
};

const hasAtLeastOneField = (data) => Object.keys(data).length > 0;
const NOTHING_TO_UPDATE = { message: "Provide at least one field to update" };

/**
 * Create an institution, optionally with its first administrator in the same
 * request. `isActive`, `createdBy` and unknown fields are rejected.
 */
export const createInstitutionSchema = z
  .object({
    name: nameField,
    code: codeField,
    institutionType: typeField,
    ...contactFields,
    admin: createAccountSchema.optional(),
  })
  .strict();

/** Super admins can change identity fields as well as contact details. */
export const superAdminUpdateSchema = z
  .object({
    name: nameField.optional(),
    code: codeField.optional(),
    institutionType: typeField.optional(),
    ...contactFields,
  })
  .strict()
  .refine(hasAtLeastOneField, NOTHING_TO_UPDATE);

/** Institution admins can only change contact details. */
export const institutionAdminUpdateSchema = z
  .object(contactFields)
  .strict()
  .refine(hasAtLeastOneField, NOTHING_TO_UPDATE);

/** Fields only a super admin may change; used to give a clear 403 to institution admins. */
export const SUPER_ADMIN_ONLY_FIELDS = Object.freeze(["name", "code", "institutionType", "isActive", "createdBy"]);

export const statusSchema = z
  .object({ isActive: z.boolean({ error: "isActive must be true or false" }) })
  .strict();

export const listInstitutionsQuerySchema = paginationQuerySchema
  .extend({ search: searchField, type: typeField.optional(), status: statusFilterField })
  .strict();
