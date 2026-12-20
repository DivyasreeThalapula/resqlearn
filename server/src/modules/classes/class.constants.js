export const CLASS_STATUSES = Object.freeze({
  ACTIVE: "active",
  ARCHIVED: "archived",
});

export const JOIN_REQUEST_STATUSES = Object.freeze({
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
});

export const CSV_MAX_ROWS = 500;
export const CSV_HEADERS = Object.freeze(["name", "email", "role", "class"]);
export const CSV_ALLOWED_ROLES = Object.freeze(["student", "teacher"]);
