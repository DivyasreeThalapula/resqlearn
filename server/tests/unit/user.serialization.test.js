import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import User from "../../src/modules/users/user.model.js";
import { toPublicUser } from "../../src/modules/users/user.serializer.js";

// Building documents in memory needs no database connection.
const makeUser = (overrides = {}) =>
  new User({ name: "Asha Rao", email: "asha@example.com", password: "$2b$12$fakehashfakehash", ...overrides });

describe("user serialisation never exposes the password hash", () => {
  it("toPublicUser returns only the allow-listed fields", () => {
    const publicUser = toPublicUser(makeUser());
    assert.deepEqual(Object.keys(publicUser).sort(), [
      "createdAt", "email", "id", "institution", "isActive", "mustChangePassword", "name", "preferences", "privacy", "role", "security", "updatedAt",
    ]);
    assert.deepEqual(Object.keys(publicUser.privacy).sort(), [
      "ageGroup", "guardianConsent", "noticeAcceptedAt", "noticeVersion", "waitingForGuardianConsent",
    ]);
    assert.equal("tokenVersion" in publicUser, false);
    assert.equal(JSON.stringify(publicUser).includes("$2b$"), false);
  });

  it("a full document sent with JSON.stringify / res.json has no hash (safety net)", () => {
    const json = JSON.parse(JSON.stringify(makeUser()));
    assert.equal(json.password, undefined);
    assert.equal(json.tokenVersion, undefined);
    assert.equal(json.__v, undefined);
    assert.equal(json.email, "asha@example.com");
  });

  it("defaults new users to the student role, active, with no institution", () => {
    const user = makeUser();
    assert.equal(user.role, "student");
    assert.equal(user.isActive, true);
    assert.equal(user.institution, null);
    assert.equal(user.tokenVersion, 0);
    assert.equal(user.mustChangePassword, false);
  });

  it("rejects roles outside the allowed list at the model level too", async () => {
    // validate() replaces the deprecated validateSync(); it needs no database.
    await assert.rejects(makeUser({ role: "admin" }).validate(), (error) => Boolean(error.errors?.role));
  });

  it("serialises the institution as an ID string, populated or not", () => {
    const institutionId = new mongoose.Types.ObjectId();
    assert.equal(toPublicUser(makeUser({ institution: institutionId })).institution, String(institutionId));
    const populatedLike = { ...makeUser().toObject(), institution: { _id: institutionId, name: "Govt School" } };
    assert.equal(toPublicUser(populatedLike).institution, String(institutionId));
  });
});
