import { Router } from "express";
import { z } from "zod";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateParams } from "../../middleware/validate.js";
import { ROLES } from "../users/user.roles.js";
import * as controller from "./certificate.controller.js";

const { SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER, STUDENT } = ROLES;

const verifyParamsSchema = z.object({
  code: z.string().trim().regex(/^RESQ-[A-F0-9]{12}$/i, "Invalid verification code"),
});

const createCertificateRouter = () => {
  const router = Router();

  // Public verification endpoint (no auth).
  router.get("/verify/:code", validateParams(verifyParamsSchema), controller.verify);

  router.use(authenticate);
  router.get("/me", authorize(STUDENT, TEACHER), controller.mine);
  router.get("/", authorize(SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER), controller.staffList);

  return router;
};

export default createCertificateRouter;
