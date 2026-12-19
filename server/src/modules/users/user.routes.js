import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { idParamsSchema } from "../../utils/queryParams.js";
import { anonymisePerson, exportPerson } from "../privacy/privacy.controller.js";
import { anonymiseSchema } from "../privacy/privacy.schemas.js";
import { ROLES } from "./user.roles.js";
import { listUsersQuerySchema } from "./user.schemas.js";
import { listAllUsers } from "./user.controller.js";
import { findUserById } from "./user.service.js";

/** Super admin only. Covers public learners, who belong to no institution. */
const loadUser = (req) => findUserById(req.validated.params.id);

const createUserRouter = () => {
  const router = Router();
  router.use(authenticate, authorize(ROLES.SUPER_ADMIN));
  router.get("/", validateQuery(listUsersQuerySchema), listAllUsers);
  router.get("/:id/export", validateParams(idParamsSchema), exportPerson(loadUser));
  router.post("/:id/anonymise", validateParams(idParamsSchema), validateBody(anonymiseSchema), anonymisePerson(loadUser));
  return router;
};

export default createUserRouter;
