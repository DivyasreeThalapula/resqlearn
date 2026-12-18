import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateTemporaryPassword, TEMPORARY_PASSWORD_LENGTH } from "../../src/modules/auth/account.service.js";
import { changePasswordSchema } from "../../src/modules/auth/auth.schemas.js";
import { newPasswordField } from "../../src/modules/users/user.schemas.js";

describe("temporary passwords", () => {
  it("always meet the password rules", () => {
    for (let i = 0; i < 500; i += 1) {
      const password = generateTemporaryPassword();
      assert.equal(password.length, TEMPORARY_PASSWORD_LENGTH);
      assert.equal(newPasswordField.safeParse(password).success, true, password);
    }
  });

  it("never use look-alike characters", () => {
    const sample = Array.from({ length: 300 }, () => generateTemporaryPassword()).join("");
    assert.doesNotMatch(sample, /[0O1lI]/);
    assert.match(sample, /^[A-Za-z2-9]+$/);
  });

  it("are different every time", () => {
    const passwords = new Set(Array.from({ length: 1000 }, () => generateTemporaryPassword()));
    assert.equal(passwords.size, 1000);
  });
});

describe("change-password request", () => {
  const valid = { currentPassword: "oldPass123", newPassword: "newPass456" };

  it("accepts a current password and a valid new one", () => {
    assert.equal(changePasswordSchema.safeParse(valid).success, true);
  });

  it("requires the current password", () => {
    const result = changePasswordSchema.safeParse({ ...valid, currentPassword: "" });
    assert.equal(result.success, false);
    assert.equal(result.error.issues[0].path[0], "currentPassword");
  });

  it("applies the normal password rules to the new password", () => {
    for (const newPassword of ["short1", "allletters", "12345678"]) {
      const result = changePasswordSchema.safeParse({ ...valid, newPassword });
      assert.equal(result.success, false, newPassword);
      assert.equal(result.error.issues[0].path[0], "newPassword");
    }
  });

  it("rejects a new password equal to the current one", () => {
    const result = changePasswordSchema.safeParse({ currentPassword: "samePass123", newPassword: "samePass123" });
    assert.equal(result.success, false);
    assert.equal(result.error.issues[0].path[0], "newPassword");
  });

  it("rejects unknown fields", () => {
    assert.equal(changePasswordSchema.safeParse({ ...valid, mustChangePassword: false }).success, false);
  });
});
