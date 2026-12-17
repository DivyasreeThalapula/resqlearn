import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AUTH_COOKIE_NAME, clearAuthCookie, setAuthCookie } from "../../src/modules/auth/auth.cookies.js";

const fakeRes = () => {
  const calls = [];
  return {
    calls,
    cookie: (...args) => calls.push(["cookie", ...args]),
    clearCookie: (...args) => calls.push(["clearCookie", ...args]),
  };
};

describe("auth cookie", () => {
  it("is HTTP-only, SameSite=Lax, limited to /api, and expires with the token", () => {
    const res = fakeRes();
    setAuthCookie(res, "token-value");
    const [, name, value, options] = res.calls[0];
    assert.equal(name, AUTH_COOKIE_NAME);
    assert.equal(value, "token-value");
    assert.deepEqual(options, { httpOnly: true, secure: false, sameSite: "lax", path: "/api", maxAge: 3600 * 1000 });
  });

  it("is cleared with exactly the same options it was set with", () => {
    const res = fakeRes();
    setAuthCookie(res, "token-value");
    clearAuthCookie(res);
    const { maxAge, ...setOptions } = res.calls[0][3];
    assert.ok(maxAge > 0);
    assert.deepEqual(res.calls[1], ["clearCookie", AUTH_COOKIE_NAME, setOptions]);
  });
});

describe("Secure flag rule", () => {
  it("is Secure in production, whatever the SameSite setting", async () => {
    const { isCookieSecure } = await import("../../src/config/env.js");
    for (const sameSite of ["lax", "strict", "none"]) {
      assert.equal(isCookieSecure({ isProduction: true, sameSite }), true, sameSite);
    }
  });

  it("is not Secure in local development (plain http://localhost)", async () => {
    const { isCookieSecure } = await import("../../src/config/env.js");
    assert.equal(isCookieSecure({ isProduction: false, sameSite: "lax" }), false);
    assert.equal(isCookieSecure({ isProduction: false, sameSite: "strict" }), false);
  });

  it("is always Secure with SameSite=None, which browsers require", async () => {
    const { isCookieSecure } = await import("../../src/config/env.js");
    assert.equal(isCookieSecure({ isProduction: false, sameSite: "none" }), true);
  });
});
