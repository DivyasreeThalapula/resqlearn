import { TEST_JWT_SECRET } from "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import config from "../../src/config/env.js";
import { isValidRequestId } from "../../src/config/logger.js";
import { identifyRequester } from "../../src/middleware/rateLimiters.js";
import { signAccessToken } from "../../src/modules/auth/auth.tokens.js";

const userId = "665f1c2b9a1d4e0012345678";
const requestWith = (token) => ({ ip: "203.0.113.7", cookies: token ? { resq_token: token } : {} });

describe("who a request is counted against", () => {
  it("a correctly signed session counts against the user", () => {
    assert.deepEqual(identifyRequester(requestWith(signAccessToken(userId))), { key: `user:${userId}`, signedIn: true });
  });

  it("no session, a forged token or an expired token count against the IP address", () => {
    const forged = jwt.sign({ ver: 0 }, "attacker-secret-attacker-secret-attacker", {
      subject: userId, issuer: "resqlearn-api", audience: "resqlearn-web", expiresIn: 60,
    });
    const expired = jwt.sign(
      { sub: userId, ver: 0, iss: "resqlearn-api", aud: "resqlearn-web", exp: Math.floor(Date.now() / 1000) - 5 },
      TEST_JWT_SECRET
    );
    for (const token of [undefined, "garbage", forged, expired]) {
      const identity = identifyRequester(requestWith(token));
      assert.equal(identity.signedIn, false);
      assert.match(identity.key, /^ip:203\.0\.113\.7/);
    }
  });

  it("is worked out once per request", () => {
    const req = requestWith(signAccessToken(userId));
    assert.equal(identifyRequester(req), identifyRequester(req));
  });
});

describe("rate limit settings", () => {
  it("default to the documented values when the environment doesn't set them", () => {
    assert.deepEqual({ ...config.rateLimits }, { user: 300, anonymous: 300, loginFailures: 10, register: 50 });
  });
});

describe("request IDs from clients or proxies", () => {
  it("are reused only when short and plain", () => {
    for (const ok of ["abc-123", "0f8fad5b-d9cb-469f-a165-70867728950e", "req_1.2"]) assert.equal(isValidRequestId(ok), true, ok);
    for (const bad of [undefined, "", "has space", "line\nbreak", "x".repeat(65), ["a"], "quote\"s"]) {
      assert.equal(isValidRequestId(bad), false, JSON.stringify(bad));
    }
  });
});
