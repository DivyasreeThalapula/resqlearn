import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateQuery } from "../../middleware/validate.js";
import { ROLES } from "./user.roles.js";
import { listUsersQuerySchema } from "./user.schemas.js";
import { listAllUsers } from "./user.controller.js";

const createUserRouter = () => {
  const router = Router();
  router.get("/", authenticate, authorize(ROLES.SUPER_ADMIN), validateQuery(listUsersQuerySchema), listAllUsers);
  return router;
};

export default createUserRouter;
