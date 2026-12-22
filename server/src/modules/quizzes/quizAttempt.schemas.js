import { z } from "zod";

export const grantExtraTimeSchema = z.object({
  minutes: z.coerce.number().int().min(1).max(240),
  reason: z.string().trim().max(300).optional().default(""),
});
