import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canManageModule, isLearner, moduleVisibilityFilter } from "../../src/modules/learning/learning.access.js";

const A = "65a000000000000000000001";
const B = "65b000000000000000000002";
const user = (role, institution = null) => ({ role, institution });

describe("module visibility", () => {
  it("super admins see everything", () => {
    assert.deepEqual(moduleVisibilityFilter(user("super_admin")), {});
  });

  it("institution admins see published global modules and all of their own institution's", () => {
    assert.deepEqual(moduleVisibilityFilter(user("institution_admin", A)), {
      $or: [{ scope: "global", status: "published" }, { scope: "institution", institution: A }],
    });
  });

  it("teachers and students see only published modules: global ones and their institution's", () => {
    for (const role of ["teacher", "student"]) {
      assert.deepEqual(moduleVisibilityFilter(user(role, A)), {
        status: "published",
        $or: [{ scope: "global" }, { scope: "institution", institution: A }],
      });
    }
  });

  it("users without an institution see published global modules only", () => {
    assert.deepEqual(moduleVisibilityFilter(user("student")), { status: "published", $or: [{ scope: "global" }] });
  });
});

describe("module management rights", () => {
  const globalModule = { scope: "global", institution: null };
  const moduleA = { scope: "institution", institution: A };

  it("super admins manage everything", () => {
    assert.equal(canManageModule(user("super_admin"), globalModule), true);
    assert.equal(canManageModule(user("super_admin"), moduleA), true);
  });

  it("institution admins manage only their own institution's modules", () => {
    assert.equal(canManageModule(user("institution_admin", A), moduleA), true);
    assert.equal(canManageModule(user("institution_admin", B), moduleA), false);
    assert.equal(canManageModule(user("institution_admin", A), globalModule), false);
    assert.equal(canManageModule(user("institution_admin", null), { scope: "institution", institution: null }), false);
  });

  it("teachers and students manage nothing, and are the only learners", () => {
    for (const role of ["teacher", "student"]) {
      assert.equal(canManageModule(user(role, A), moduleA), false);
      assert.equal(isLearner(user(role, A)), true);
    }
    assert.equal(isLearner(user("institution_admin", A)), false);
    assert.equal(isLearner(user("super_admin")), false);
  });
});
