import { CSV_ALLOWED_ROLES, CSV_HEADERS, CSV_MAX_ROWS } from "./class.constants.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const getCsvTemplate = () =>
  [
    CSV_HEADERS.join(","),
    "Aarav Sharma,aarav@school.edu,student,Grade 8A",
    "Priya Nair,priya@school.edu,teacher,Grade 8A",
  ].join("\n") + "\n";

/** Minimal RFC-4180 style CSV line parser (handles quoted values and commas). */
const parseCsvLine = (line) => {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
};

/**
 * Parses CSV text into `{ headers, rows }` where each row keeps its 1-based
 * spreadsheet line number (header is line 1, first data row is line 2).
 */
export const parseCsvText = (csvText) => {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { error: "CSV file is empty.", rows: [] };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const missing = CSV_HEADERS.filter((h) => !headers.includes(h));
  if (missing.length > 0) {
    return {
      error: `Missing required CSV column(s): ${missing.join(", ")}`,
      rows: [],
    };
  }

  const dataLines = lines.slice(1);
  if (dataLines.length === 0) {
    return { error: "CSV file has headers but no data rows.", rows: [] };
  }

  if (dataLines.length > CSV_MAX_ROWS) {
    return {
      error: `CSV import is capped at ${CSV_MAX_ROWS} rows (found ${dataLines.length}).`,
      rows: [],
    };
  }

  const idx = Object.fromEntries(CSV_HEADERS.map((h) => [h, headers.indexOf(h)]));
  const rows = dataLines.map((line, i) => {
    const cols = parseCsvLine(line);
    return {
      rowNumber: i + 2,
      name: cols[idx.name] ?? "",
      email: (cols[idx.email] ?? "").toLowerCase(),
      role: (cols[idx.role] ?? "").toLowerCase(),
      className: cols[idx.class] ?? "",
    };
  });

  return { error: null, rows };
};

/**
 * Validates every row against existing users and this institution's active classes.
 * Returns `{ validRows, errors }` without writing anything to the database.
 */
export const validateCsvRows = ({ rows, existingEmails, classByName, ambiguousClassNames = new Set() }) => {
  const seenEmails = new Set();
  const validRows = [];
  const errors = [];

  for (const row of rows) {
    const rowErrors = [];

    if (!row.name || row.name.length < 2) {
      rowErrors.push("Name must be at least 2 characters.");
    }

    if (!row.email || !EMAIL_REGEX.test(row.email)) {
      rowErrors.push(`Invalid email "${row.email}".`);
    } else if (seenEmails.has(row.email)) {
      rowErrors.push(`Duplicate email "${row.email}" in CSV.`);
    } else if (existingEmails.has(row.email)) {
      rowErrors.push(`Email "${row.email}" already exists.`);
    }

    if (!CSV_ALLOWED_ROLES.includes(row.role)) {
      rowErrors.push(`Invalid role "${row.role}". Allowed: ${CSV_ALLOWED_ROLES.join(", ")}.`);
    }

    const matchedClass = classByName.get(row.className.toLowerCase());
    if (!row.className || !matchedClass) {
      rowErrors.push(`Unknown class "${row.className}" in this institution.`);
    } else if (ambiguousClassNames.has(row.className.toLowerCase())) {
      rowErrors.push(
        `More than one active class is called "${row.className}" (different academic years). Rename or archive one, then import again.`
      );
    }

    if (row.email) seenEmails.add(row.email);

    if (rowErrors.length > 0) {
      errors.push({ row: row.rowNumber, email: row.email, messages: rowErrors });
    } else {
      validRows.push({
        ...row,
        classDoc: matchedClass,
      });
    }
  }

  return { validRows, errors };
};

/** Escapes a single CSV cell value. */
const escapeCsvCell = (value) => {
  const str = String(value ?? "");
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

/** Builds a downloadable CSV string of temporary passwords (shown once). */
export const buildTempPasswordCsv = (createdUsers) => {
  const header = "name,email,role,class,temporaryPassword";
  const lines = createdUsers.map((u) =>
    [u.name, u.email, u.role, u.className, u.temporaryPassword].map(escapeCsvCell).join(",")
  );
  return [header, ...lines].join("\n") + "\n";
};
