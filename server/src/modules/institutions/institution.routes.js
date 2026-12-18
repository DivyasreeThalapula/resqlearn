import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import authorize from "../../middleware/authorize.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { ROLES } from "../users/user.roles.js";
import {
  createAccountSchema,
  listMembersQuerySchema,
  memberParamsSchema,
  updateAccountSchema,
} from "../users/user.schemas.js";
import ApiError from "../../utils/ApiError.js";
import { idParamsSchema } from "../../utils/queryParams.js";
import * as institutions from "./institution.controller.js";
import { createMember, listMembers, resetPassword, updateMember } from "./members.controller.js";
import { loadAccessibleInstitution, requireActiveInstitution } from "./institution.middleware.js";
import {
  createInstitutionSchema,
  institutionAdminUpdateSchema,
  listInstitutionsQuerySchema,
  statusSchema,
  SUPER_ADMIN_ONLY_FIELDS,
  superAdminUpdateSchema,
} from "./institution.schemas.js";

const { SUPER_ADMIN, INSTITUTION_ADMIN, TEACHER, STUDENT } = ROLES;

/** Super admins may edit everything; institution admins only contact details. */
const validateInstitutionUpdate = (req, res, next) => {
  if (req.user.role === SUPER_ADMIN) return validateBody(superAdminUpdateSchema)(req, res, next);

  const blocked = SUPER_ADMIN_ONLY_FIELDS.filter((field) => Object.hasOwn(req.body ?? {}, field));
  if (blocked.length > 0) throw ApiError.forbidden(`Only a super admin can change: ${blocked.join(", ")}`);
  return validateBody(institutionAdminUpdateSchema)(req, res, next);
};

// Who may manage each kind of member.
const MEMBER_ROUTES = [
  { path: "admins", role: INSTITUTION_ADMIN, managedBy: [SUPER_ADMIN] },
  { path: "teachers", role: TEACHER, managedBy: [SUPER_ADMIN, INSTITUTION_ADMIN] },
  { path: "students", role: STUDENT, managedBy: [SUPER_ADMIN, INSTITUTION_ADMIN] },
];

const createInstitutionRouter = () => {
  const router = Router();
  router.use(authenticate);

  // Platform-wide routes: super admins only.
  router.get("/stats", authorize(SUPER_ADMIN), institutions.platformStats);
  router.get("/", authorize(SUPER_ADMIN), validateQuery(listInstitutionsQuerySchema), institutions.list);
  router.post("/", authorize(SUPER_ADMIN), validateBody(createInstitutionSchema), institutions.create);

  // Routes for one institution. Teachers and students are rejected first (403),
  // then the ID is validated (400) and access to that institution checked (404).
  const one = Router({ mergeParams: true });
  router.use(
    "/:id",
    authorize(SUPER_ADMIN, INSTITUTION_ADMIN),
    validateParams(idParamsSchema),
    loadAccessibleInstitution,
    one
  );

  one.get("/", institutions.getOne);
  one.patch("/", validateInstitutionUpdate, institutions.update);
  one.patch("/status", authorize(SUPER_ADMIN), validateBody(statusSchema), institutions.setStatus);
  one.get("/stats", institutions.institutionStats);

  for (const { path, role, managedBy } of MEMBER_ROUTES) {
    const allowed = authorize(...managedBy);
    one.get(`/${path}`, allowed, validateQuery(listMembersQuerySchema), listMembers(role));
    one.post(`/${path}`, allowed, requireActiveInstitution, validateBody(createAccountSchema), createMember(role));
    one.patch(
      `/${path}/:userId`,
      allowed,
      validateParams(memberParamsSchema),
      validateBody(updateAccountSchema),
      updateMember(role)
    );
    // Same permissions as editing the member: super admins reset admins;
    // super admins and the institution's own admins reset teachers and students.
    one.post(
      `/${path}/:userId/reset-password`,
      allowed,
      validateParams(memberParamsSchema),
      resetPassword(role)
    );
  }

  return router;
};

export default createInstitutionRouter;
