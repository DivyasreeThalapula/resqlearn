import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createInstitutionSchema,
  institutionAdminUpdateSchema,
  listInstitutionsQuerySchema,
  statusSchema,
  superAdminUpdateSchema,
} from "../../src/modules/institutions/institution.schemas.js";
import { toPublicInstitution } from "../../src/modules/institutions/institution.serializer.js";
import Institution from "../../src/modules/institutions/institution.model.js";

const valid = { name: "  Government   High  School ", code: " ghs-hyd-01 ", institutionType: "school" };
const fields = (result) => result.error.issues.map((i) => i.path.join(".") || i.keys?.join(","));

describe("createInstitutionSchema", () => {
  it("normalises name (trim + single spaces) and code (upper case)", () => {
    const result = createInstitutionSchema.safeParse(valid);
    assert.equal(result.success, true);
    assert.equal(result.data.name, "Government High School");
    assert.equal(result.data.code, "GHS-HYD-01");
  });

  it("rejects an unknown institution type", () => {
    assert.deepEqual(fields(createInstitutionSchema.safeParse({ ...valid, institutionType: "university" })), ["institutionType"]);
  });

  for (const code of ["ab", "has space", "ghs_01", "x".repeat(21), "ÉCOLE-1"]) {
    it(`rejects the code ${JSON.stringify(code)}`, () => {
      assert.equal(createInstitutionSchema.safeParse({ ...valid, code }).success, false);
    });
  }

  it("validates optional contact details", () => {
    const ok = createInstitutionSchema.safeParse({
      ...valid,
      email: " Office@School.EDU.in ",
      phone: "+91 40-2345 6789",
      website: "https://school.edu.in",
      address: { city: "Hyderabad", state: "Telangana", country: "India", postalCode: "500001" },
    });
    assert.equal(ok.success, true);
    assert.equal(ok.data.email, "office@school.edu.in");

    const bad = createInstitutionSchema.safeParse({
      ...valid,
      email: "nope",
      phone: "call me",
      website: "javascript:alert(1)",
      address: { city: "x".repeat(101) },
    });
    assert.deepEqual(fields(bad).sort(), ["address.city", "email", "phone", "website"]);
  });

  for (const website of ["ftp://school.edu", "http://localhost", "school.edu"]) {
    it(`rejects the website ${website}`, () => {
      assert.equal(createInstitutionSchema.safeParse({ ...valid, website }).success, false);
    });
  }

  it("turns an empty optional field into null", () => {
    assert.equal(createInstitutionSchema.safeParse({ ...valid, phone: "" }).data.phone, null);
  });

  for (const extra of [{ isActive: false }, { createdBy: "665f1c2b9a1d4e0012345678" }, { owner: "x" }]) {
    it(`rejects the protected/unknown field ${Object.keys(extra)[0]}`, () => {
      assert.equal(createInstitutionSchema.safeParse({ ...valid, ...extra }).success, false);
    });
  }

  it("validates the optional first administrator and never accepts a role for them", () => {
    const admin = { name: "Ravi Kumar", email: "ravi@school.edu.in", password: "safePass123" };
    assert.equal(createInstitutionSchema.safeParse({ ...valid, admin }).success, true);
    assert.equal(createInstitutionSchema.safeParse({ ...valid, admin: { ...admin, role: "super_admin" } }).success, false);
    assert.equal(createInstitutionSchema.safeParse({ ...valid, admin: { ...admin, password: "short" } }).success, false);
  });
});

describe("institution update schemas", () => {
  it("super admins can change identity and contact fields", () => {
    const result = superAdminUpdateSchema.safeParse({ name: "New Name", code: "new-1", institutionType: "college" });
    assert.equal(result.success, true);
    assert.equal(result.data.code, "NEW-1");
  });

  it("institution admins can change contact details only", () => {
    assert.equal(institutionAdminUpdateSchema.safeParse({ phone: "+91 98765 43210" }).success, true);
    for (const field of [{ code: "NEW-1" }, { name: "New" }, { institutionType: "college" }, { isActive: false }]) {
      assert.equal(institutionAdminUpdateSchema.safeParse(field).success, false, Object.keys(field)[0]);
    }
  });

  it("requires at least one field", () => {
    assert.equal(superAdminUpdateSchema.safeParse({}).success, false);
    assert.equal(institutionAdminUpdateSchema.safeParse({}).success, false);
  });

  it("status must be a real boolean", () => {
    assert.equal(statusSchema.safeParse({ isActive: false }).success, true);
    assert.equal(statusSchema.safeParse({ isActive: "false" }).success, false);
    assert.equal(statusSchema.safeParse({ isActive: true, code: "X" }).success, false);
  });
});

describe("listInstitutionsQuerySchema", () => {
  it("applies defaults and converts numbers", () => {
    assert.deepEqual(listInstitutionsQuerySchema.parse({ page: "2" }), { page: 2, limit: 20, status: "all" });
  });

  it("rejects invalid paging, filters and unknown parameters", () => {
    for (const query of [{ limit: "500" }, { page: "0" }, { page: "abc" }, { status: "deleted" }, { type: "uni" }, { sort: "x" }]) {
      assert.equal(listInstitutionsQuerySchema.safeParse(query).success, false, JSON.stringify(query));
    }
  });
});

describe("toPublicInstitution", () => {
  it("returns public fields only, with every address field present", () => {
    const doc = new Institution({ ...valid, code: "GHS-1", createdBy: "665f1c2b9a1d4e0012345678", address: { city: "Pune" } });
    const json = toPublicInstitution(doc);
    assert.equal(json.createdBy, undefined);
    assert.equal(json.__v, undefined);
    assert.deepEqual(json.address, { street: null, city: "Pune", state: null, postalCode: null, country: null });
    assert.equal(json.isActive, true);
  });
});
