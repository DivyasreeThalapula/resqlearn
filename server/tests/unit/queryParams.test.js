import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { containsText, objectIdSchema, statusFilter } from "../../src/utils/queryParams.js";
import { topologySupportsTransactions } from "../../src/utils/transaction.js";
import { listUsersQuerySchema, updateAccountSchema } from "../../src/modules/users/user.schemas.js";

describe("query helpers", () => {
  it("search treats special characters literally", () => {
    assert.equal(containsText(".*").test("anything"), false);
    assert.equal(containsText(".*").test("a .* b"), true);
    assert.equal(containsText("(a+)+$").test("aaaaaaaaaaaaaaaaaaaaaaaa!"), false);
    assert.equal(containsText("GHS").test("ghs-hyd-01"), true, "case-insensitive");
  });

  it("maps status filters", () => {
    assert.deepEqual(statusFilter("active"), { isActive: true });
    assert.deepEqual(statusFilter("inactive"), { isActive: false });
    assert.deepEqual(statusFilter("all"), {});
  });

  it("accepts only 24-character hexadecimal IDs", () => {
    assert.equal(objectIdSchema.safeParse("665f1c2b9a1d4e0012345678").success, true);
    for (const bad of ["123", "zzzzzzzzzzzzzzzzzzzzzzzz", "aaaaaaaaaaaa", "665f1c2b9a1d4e0012345678x"]) {
      assert.equal(objectIdSchema.safeParse(bad).success, false, bad);
    }
  });

  it("knows which MongoDB deployments support transactions (from the `hello` reply)", () => {
    assert.equal(topologySupportsTransactions({ isWritablePrimary: true, setName: "atlas-abc-shard-0" }), true, "replica set / Atlas");
    assert.equal(topologySupportsTransactions({ isWritablePrimary: true, msg: "isdbgrid" }), true, "sharded cluster (mongos)");
    assert.equal(topologySupportsTransactions({ isWritablePrimary: true, maxWireVersion: 25 }), false, "standalone");
    assert.equal(topologySupportsTransactions(undefined), false);
  });
});

describe("user management schemas", () => {
  it("admins can change name, email and active status only", () => {
    assert.equal(updateAccountSchema.safeParse({ name: "New Name", isActive: false }).success, true);
    for (const field of [{ role: "super_admin" }, { institution: "665f1c2b9a1d4e0012345678" }, { password: "newPass123" }]) {
      assert.equal(updateAccountSchema.safeParse(field).success, false, Object.keys(field)[0]);
    }
    assert.equal(updateAccountSchema.safeParse({}).success, false, "empty update");
  });

  it("super admin user search validates role and institution filters", () => {
    assert.equal(listUsersQuerySchema.safeParse({ role: "teacher", institution: "665f1c2b9a1d4e0012345678" }).success, true);
    assert.equal(listUsersQuerySchema.safeParse({ role: "principal" }).success, false);
    assert.equal(listUsersQuerySchema.safeParse({ institution: "abc" }).success, false);
  });
});
