import { z } from "zod";
import { CHECKLIST_STATUSES } from "./checklistAssessment.model.js";
import { DRILL_TYPES, FOLLOW_UP_STATUSES } from "./drill.model.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");

export const drillParamsSchema = z.object({ drillId: objectId });
export const assessmentParamsSchema = z.object({ assessmentId: objectId });
export const actionParamsSchema = z.object({ drillId: objectId, actionId: objectId });

export const createDrillSchema = z.object({
  type: z.enum(DRILL_TYPES),
  title: z.string().trim().min(2).max(160),
  scheduledDate: z.coerce.date(),
  classes: z.array(objectId).default([]),
});

export const recordDrillResultSchema = z.object({
  evacuationTimeSeconds: z.coerce.number().int().min(0).max(86_400),
  headcount: z.coerce.number().int().min(0).max(100_000),
  problemsFound: z.string().trim().max(2000).optional().default(""),
  followUpActions: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(200),
        owner: z.string().trim().min(2).max(120),
        dueDate: z.coerce.date(),
        status: z.enum(FOLLOW_UP_STATUSES).optional().default("open"),
      })
    )
    .optional()
    .default([]),
});

export const updateFollowUpSchema = z.object({
  status: z.enum(FOLLOW_UP_STATUSES),
});

export const addClassNoteSchema = z.object({
  classId: objectId,
  note: z.string().trim().min(2).max(1000),
});

export const upsertTemplateSchema = z.object({
  title: z.string().trim().min(2).max(160),
  items: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(80),
        category: z.string().trim().min(1).max(100),
        title: z.string().trim().min(2).max(200),
        description: z.string().trim().max(1000).optional().default(""),
        source: z.string().trim().max(240).optional().default(""),
      })
    )
    .min(1),
});

export const createAssessmentSchema = z.object({
  assessmentDate: z.coerce.date(),
  label: z.string().trim().max(120).optional().default(""),
});

export const updateAssessmentItemSchema = z.object({
  itemKey: z.string().trim().min(1).max(80),
  status: z.enum(CHECKLIST_STATUSES),
  notes: z.string().trim().max(1000).optional().default(""),
  owner: z.string().trim().max(120).optional().default(""),
});

const safeImageUrl = z
  .string()
  .trim()
  .max(2000)
  .refine(
    (v) => v === "" || /^https?:\/\//i.test(v) || /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,/i.test(v),
    "Must be an http(s) URL or base64 image data URL"
  );

export const updateEmergencyInfoSchema = z.object({
  contacts: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        role: z.string().trim().min(1).max(120),
        phone: z.string().trim().min(3).max(40),
        notes: z.string().trim().max(240).optional().default(""),
      })
    )
    .default([]),
  assemblyPoints: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        location: z.string().trim().min(1).max(240),
        forClasses: z.string().trim().max(200).optional().default(""),
      })
    )
    .default([]),
  evacuationMapUrl: safeImageUrl.optional().default(""),
  evacuationMapAlt: z.string().trim().max(240).optional().default("Evacuation map"),
  markReviewed: z.boolean().optional().default(true),
});

export const listDrillsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  institutionId: objectId.optional(),
});
