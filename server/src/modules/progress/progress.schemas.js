import { z } from "zod";
import { objectIdSchema } from "../../utils/queryParams.js";

export const SYNC_MAX_CHANGES = 200;

/** One lesson completion made offline, as queued by the web app. */
const offlineChange = z
  .object({
    // The device's own ID for this change (to match results back to the queue).
    id: z.string().trim().min(1).max(64),
    moduleId: objectIdSchema,
    lessonId: objectIdSchema,
    action: z.enum(["complete", "uncomplete"]),
    occurredAt: z.iso.datetime({ offset: true, error: "occurredAt must be an ISO date and time" }),
  })
  .strict();

export const progressSyncSchema = z
  .object({ changes: z.array(offlineChange).min(1).max(SYNC_MAX_CHANGES, `At most ${SYNC_MAX_CHANGES} changes at a time`) })
  .strict();
