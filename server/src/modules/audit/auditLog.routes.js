import { Router } from "express";
import { z } from "zod";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateQuery } from "../../middleware/validate.js";
import { ROLES } from "../users/user.roles.js";
import { listAuditLogs } from "./auditLog.service.js";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  action: z.string().trim().optional(),
});

export const createAuditLogRouter = () => {
  const router = Router();
  router.use(authenticate, authorize(ROLES.SUPER_ADMIN, ROLES.INSTITUTION_ADMIN));

  router.get("/", validateQuery(querySchema), async (req, res) => {
    const { items, pagination } = await listAuditLogs(req.user, req.validated.query);
    res.status(200).json({ success: true, logs: items, pagination });
  });

  return router;
};
