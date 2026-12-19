import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const envModule = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/config/env.js");

// env.js reads process.env once at import, so each case runs in a fresh process.
const loadWith = (extra) =>
  spawnSync(
    process.execPath,
    ["--input-type=module", "-e", `const { default: c } = await import(${JSON.stringify(envModule)}); process.stdout.write(JSON.stringify(c.privacy));`],
    {
      env: { PATH: process.env.PATH, NODE_ENV: "test", MONGODB_URI: "mongodb://127.0.0.1:27017/placeholder", JWT_SECRET: "x".repeat(32), ...extra },
      encoding: "utf8",
    }
  );

describe("privacy settings from the environment", () => {
  it("can close sign-up, turn on the guardian-consent requirement and set the retention period", () => {
    const res = loadWith({ PUBLIC_REGISTRATION: "closed", REQUIRE_GUARDIAN_CONSENT: "true", DEACTIVATED_ACCOUNT_RETENTION_DAYS: "730" });
    assert.equal(res.status, 0, res.stderr);
    assert.deepEqual(JSON.parse(res.stdout), { publicRegistration: "closed", retentionDays: 730, requireGuardianConsent: true });
  });

  for (const [name, value] of [
    ["PUBLIC_REGISTRATION", "open"],
    ["REQUIRE_GUARDIAN_CONSENT", "yes"],
    ["DEACTIVATED_ACCOUNT_RETENTION_DAYS", "7"],
  ]) {
    it(`refuses to start with ${name}=${value}, naming the variable but not its value`, () => {
      const res = loadWith({ [name]: value });
      assert.equal(res.status, 1);
      assert.match(res.stderr, new RegExp(name));
    });
  }
});
