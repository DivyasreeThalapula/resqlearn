import { z } from "zod";
import { clearable } from "../../utils/schemaHelpers.js";
import { REVIEW_LIMITS as L } from "./review.constants.js";

const httpsUrl = z
  .string()
  .trim()
  .refine((val) => {
    try {
      return new URL(val).protocol === "https:";
    } catch {
      return false;
    }
  }, "Reference URL must be a valid https:// link");

export const sourceReferenceInputSchema = z
  .object({
    title: z
      .string({ error: "Reference title is required" })
      .trim()
      .min(L.refTitleMin, `Reference title must be at least ${L.refTitleMin} characters`)
      .max(L.refTitleMax, `Reference title must be at most ${L.refTitleMax} characters`),
    organization: z
      .string({ error: "Organization is required" })
      .trim()
      .min(L.refOrgMin, `Organization must be at least ${L.refOrgMin} characters`)
      .max(L.refOrgMax, `Organization must be at most ${L.refOrgMax} characters`),
    url: clearable(httpsUrl),
    section: clearable(z.string().trim().max(L.refSectionMax, `Section must be at most ${L.refSectionMax} characters`)),
    year: z.number().int().min(1950).max(2100).nullish(),
    notes: clearable(z.string().trim().max(L.refNotesMax, `Notes must be at most ${L.refNotesMax} characters`)),
  })
  .strict();

export const sourceReferencesField = z
  .array(sourceReferenceInputSchema, { error: "Source references must be a list" })
  .max(L.refsMax, `At most ${L.refsMax} source references are allowed`);

const commentText = z
  .string({ error: "Comment is required" })
  .trim()
  .min(L.commentMin, `Comment must be at least ${L.commentMin} characters`)
  .max(L.commentMax, `Comment must be at most ${L.commentMax} characters`);

export const submitReviewSchema = z
  .object({
    comment: z.string().trim().max(L.commentMax).optional(),
  })
  .strict();

export const approveReviewSchema = z
  .object({
    expectedVersion: z.number().int().min(1).optional(),
    comment: z.string().trim().max(L.commentMax).optional(),
  })
  .strict();

export const requestChangesSchema = z
  .object({
    comment: commentText,
    expectedVersion: z.number().int().min(1).optional(),
  })
  .strict();

export const addCommentSchema = z
  .object({
    body: commentText,
  })
  .strict();
