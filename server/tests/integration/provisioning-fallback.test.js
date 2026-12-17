import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import Institution from "../../src/modules/institutions/institution.model.js";
import { createInstitution } from "../../src/modules/institutions/institution.service.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { supportsTransactions } from "../../src/utils/transaction.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestUser } from "../helpers/fixtures.js";

// A standalone MongoDB (like a basic local install) cannot run transactions.
// These tests prove the fallback path still never leaves half-created data.
const data = {
  name: "Fallback School",
  code: "FB-1",
  institutionType: "school",
  admin: { name: "Asha Rao", email: "asha@fb.edu", password: "safePass123" },
};

let actor;
before(() => startTestDb({ replSet: false }));
after(stopTestDb);
beforeEach(async () => {
  await clearTestDb();
  actor = (await createTestUser(ROLES.SUPER_ADMIN)).user;
});

describe("institution + admin creation without transaction support", () => {
  it("detects that this standalone server can't run transactions", async () => {
    assert.equal(await supportsTransactions(), false);
  });

  it("still creates both", async () => {
    const { institution, admin } = await createInstitution(structuredClone(data), actor);
    assert.equal(admin.role, ROLES.INSTITUTION_ADMIN);
    assert.equal(String(admin.institution), String(institution._id));
    assert.equal(await Institution.countDocuments(), 1);
    assert.equal(await User.countDocuments({ role: ROLES.INSTITUTION_ADMIN }), 1);
  });

  it("deletes the new institution if the admin can't be created", async () => {
    const originalCreate = User.create;
    User.create = async () => {
      throw new Error("simulated failure while saving the admin");
    };
    try {
      await assert.rejects(() => createInstitution(structuredClone(data), actor), /simulated failure/);
    } finally {
      User.create = originalCreate;
    }
    assert.equal(await Institution.countDocuments(), 0);
    assert.equal(await User.countDocuments({ role: ROLES.INSTITUTION_ADMIN }), 0);
  });
});
