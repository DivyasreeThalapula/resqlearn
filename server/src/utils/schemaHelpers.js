import { z } from "zod";
import { LANGUAGE_CODES } from "../config/languages.js";

/**
 * An optional field that can also be cleared: "" or null means "remove it",
 * and leaving it out means "don't change it".
 */
export const clearable = (schema) =>
  z
    .union([schema, z.literal(""), z.null()])
    .optional()
    .transform((value) => (value === "" ? null : value));

/** For PATCH bodies: at least one field must be sent. */
export const atLeastOneField = [
  (data) => Object.keys(data).length > 0,
  { message: "Provide at least one field to update" },
];

/** Trims and turns runs of spaces/newlines into single spaces. */
export const collapseSpaces = (value) => value.replace(/\s+/g, " ");

/** A content language code from config/languages.js (only English until decision D9). */
export const languageField = z.enum(LANGUAGE_CODES, { error: "That language isn't available yet" });
