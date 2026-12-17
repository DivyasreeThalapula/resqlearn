export const ROLES = Object.freeze({
  SUPER_ADMIN: "super_admin",
  INSTITUTION_ADMIN: "institution_admin",
  TEACHER: "teacher",
  STUDENT: "student",
});

export const ALL_ROLES = Object.freeze(Object.values(ROLES));

// Public registration always creates this role. Every other role must be
// granted by an authorised workflow (to be built in a later phase).
export const PUBLIC_REGISTRATION_ROLE = ROLES.STUDENT;
