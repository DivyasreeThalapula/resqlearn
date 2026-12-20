import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildTempPasswordCsv,
  getCsvTemplate,
  parseCsvText,
  validateCsvRows,
} from "../../src/modules/classes/class.csv.js";

describe("class CSV helpers", () => {
  it("returns a template with required headers", () => {
    const template = getCsvTemplate();
    assert.ok(template.startsWith("name,email,role,class\n"));
  });

  it("rejects empty CSV or missing columns", () => {
    assert.ok(parseCsvText("").error);
    assert.ok(parseCsvText("name,email\nAarav,a@school.edu").error);
  });

  it("flags bad emails, duplicates, invalid roles and unknown classes", () => {
    const csv = [
      "name,email,role,class",
      "Aarav,bad-email,student,Grade 8A",
      "Priya,dup@school.edu,student,Grade 8A",
      "Rohan,dup@school.edu,student,Grade 8A",
      "Meera,exists@school.edu,student,Grade 8A",
      "Kabir,kabir@school.edu,admin,Grade 8A",
      "Ananya,ananya@school.edu,student,Unknown Class",
      "Valid,valid@school.edu,student,Grade 8A",
    ].join("\n");

    const parsed = parseCsvText(csv);
    assert.equal(parsed.error, null);

    const { validRows, errors } = validateCsvRows({
      rows: parsed.rows,
      existingEmails: new Set(["exists@school.edu"]),
      classByName: new Map([["grade 8a", { _id: "c1", name: "Grade 8A" }]]),
    });

    assert.equal(validRows.length, 2);
    assert.equal(validRows[0].email, "dup@school.edu");
    assert.equal(validRows[1].email, "valid@school.edu");
    assert.equal(errors.length, 5);

  });

  it("refuses a class name shared by two active classes instead of guessing the academic year (D4)", () => {
    const parsed = parseCsvText("name,email,role,class\nAarav,aarav@school.edu,student,grade 8a\n");
    const { validRows, errors } = validateCsvRows({
      rows: parsed.rows,
      existingEmails: new Set(),
      classByName: new Map([["grade 8a", { _id: "c1", name: "Grade 8A" }]]),
      ambiguousClassNames: new Set(["grade 8a"]),
    });
    assert.equal(validRows.length, 0);
    assert.match(errors[0].messages[0], /More than one active class is called "grade 8a"/);
  });

  it("builds a downloadable temporary password CSV", () => {
    const out = buildTempPasswordCsv([
      {
        name: "Aarav",
        email: "aarav@school.edu",
        role: "student",
        className: "Grade 8A",
        temporaryPassword: "TempPassword1!",
      },
    ]);
    assert.ok(out.includes("name,email,role,class,temporaryPassword"));
    assert.ok(out.includes("TempPassword1!"));
  });
});
