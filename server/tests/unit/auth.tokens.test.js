import { TEST_JWT_SECRET } from "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { signAccessToken, verifyAccessToken } from "../../src/modules/auth/auth.tokens.js";

const userId = "665f1c2b9a1d4e0012345678";
const claims = { sub: userId, iss: "resqlearn-api", aud: "resqlearn-web" };

describe("access tokens", () => {
  it("contain only the user ID, the session version and an expiry", () => {
    const payload = verifyAccessToken(signAccessToken(userId));
    assert.equal(payload.sub, userId);
    assert.equal(payload.ver, 0);
    assert.equal(payload.exp - payload.iat, 60 * 60); // JWT_EXPIRES_IN_HOURS=1 in tests
    assert.deepEqual(Object.keys(payload).sort(), ["aud", "exp", "iat", "iss", "sub", "ver"]);
  });

  it("carry the session version they were issued with", () => {
    assert.equal(verifyAccessToken(signAccessToken(userId, 3)).ver, 3);
  });

  it("rejects an expired token", () => {
    const expired = jwt.sign({ ...claims, exp: Math.floor(Date.now() / 1000) - 10 }, TEST_JWT_SECRET);
    assert.throws(() => verifyAccessToken(expired), { name: "TokenExpiredError" });
  });

  it("rejects a token signed with another secret", () => {
    const forged = jwt.sign(claims, "some-other-secret-some-other-secret-1234", { expiresIn: 60 });
    assert.throws(() => verifyAccessToken(forged), { name: "JsonWebTokenError" });
  });

  it("rejects an unsigned (alg: none) token", () => {
    const unsigned = jwt.sign(claims, null, { algorithm: "none", expiresIn: 60 });
    assert.throws(() => verifyAccessToken(unsigned), { name: "JsonWebTokenError" });
  });

  it("rejects a token whose payload was edited", () => {
    const [header, , signature] = signAccessToken(userId).split(".");
    const editedPayload = Buffer.from(JSON.stringify({ ...claims, sub: "000000000000000000000000" })).toString("base64url");
    assert.throws(() => verifyAccessToken(`${header}.${editedPayload}.${signature}`), { name: "JsonWebTokenError" });
  });

  it("rejects a token meant for another audience", () => {
    const other = jwt.sign({ ...claims, aud: "another-app" }, TEST_JWT_SECRET, { expiresIn: 60 });
    assert.throws(() => verifyAccessToken(other), { name: "JsonWebTokenError" });
  });
});
