import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateBody, validateQuery } from "../../middleware/validate.js";
import { ROLES } from "../users/user.roles.js";
import * as controller from "./assignment.controller.js";
import { createAssignmentSchema, listAssignmentsQuerySchema } from "./assignment.schemas.js";

const { SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER, STUDENT } = ROLES;

const createAssignmentRouter = () => {
  const router = Router();
  router.use(authenticate);

  router.get(
    "/",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER, STUDENT),
    validateQuery(listAssignmentsQuerySchema),
    controller.list
  );
  router.post(
    "/",
    authorize(INSTITUTION_ADMIN, TEACHER),
    validateBody(createAssignmentSchema),
    controller.create
  );

  return router;
};

export default createAssignmentRouter;
