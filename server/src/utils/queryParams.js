import { z } from "zod";

/** A MongoDB ObjectId: exactly 24 hexadecimal characters. */
export const objectIdSchema = z
  .string({ error: "ID is required" })
  .regex(/^[a-f\d]{24}$/i, "Invalid ID");

export const idParamsSchema = z.object({ id: objectIdSchema });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int("Page must be a whole number").min(1).max(10_000).default(1),
  limit: z.coerce.number().int("Limit must be a whole number").min(1).max(100).default(20),
});

export const searchField = z
  .string()
  .trim()
  .max(100, "Search is too long")
  .optional()
  .transform((value) => value || undefined);

export const statusFilterField = z
  .enum(["active", "inactive", "all"], { error: "Status must be active, inactive or all" })
  .default("all");

/** Turns ?status=active|inactive|all into a Mongo filter. */
export const statusFilter = (status) => {
  if (status === "active") return { isActive: true };
  if (status === "inactive") return { isActive: false };
  return {};
};

/**
 * Case-insensitive "contains" match. User input is escaped so characters like
 * ".*" are matched literally and can't build slow or unexpected patterns.
 */
export const containsText = (text) =>
  new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
