import { z } from "zod";
import { CLASS_STATUSES, JOIN_REQUEST_STATUSES } from "./class.constants.js";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

export const classParamsSchema = z.object({
  id: objectId,
  classId: objectId,
});

export const joinRequestParamsSchema = z.object({
  id: objectId,
  requestId: objectId,
});

export const createClassSchema = z.object({
  name: z.string().trim().min(1, "Class name is required").max(100),
  gradeOrYear: z.string().trim().min(1, "Grade or year is required").max(50),
  academicYear: z.string().trim().min(1, "Academic year is required").max(20),
  teachers: z.array(objectId).optional().default([]),
  students: z.array(objectId).optional().default([]),
});

export const updateClassSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    gradeOrYear: z.string().trim().min(1).max(50).optional(),
    academicYear: z.string().trim().min(1).max(20).optional(),
    teachers: z.array(objectId).optional(),
    status: z.enum(Object.values(CLASS_STATUSES)).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

export const moveStudentSchema = z.object({
  studentId: objectId,
  targetClassId: objectId,
});

export const listClassesQuerySchema = z.object({
  status: z.enum(Object.values(CLASS_STATUSES)).optional(),
  academicYear: z.string().trim().max(20).optional(),
});

export const csvImportSchema = z.object({
  csv: z.string().min(1, "CSV content is required"),
});

export const createJoinCodeSchema = z.object({
  expiresAt: z.coerce.date(),
  maxUses: z.coerce.number().int().min(1).max(1000),
});

export const joinWithCodeSchema = z.object({
  code: z.string().trim().min(6).max(16),
});

export const listJoinRequestsQuerySchema = z.object({
  status: z.enum(Object.values(JOIN_REQUEST_STATUSES)).optional(),
});
