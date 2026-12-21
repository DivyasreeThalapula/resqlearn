import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { ROLES } from "../users/user.roles.js";
import * as controller from "./learnerHome.controller.js";

const createLearnerHomeRouter = () => {
  const router = Router();
  router.use(authenticate);
  router.get("/home", authorize(ROLES.STUDENT, ROLES.TEACHER), controller.home);
  return router;
};

export default createLearnerHomeRouter;
