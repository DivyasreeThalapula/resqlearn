import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import {
  exceedsBcryptLimit,
  hashPassword,
  MAX_PASSWORD_BYTES,
  passwordByteLength,
  SALT_ROUNDS,
  verifyPassword,
} from "../../src/utils/password.js";

const EMOJI = "😀"; // 1 character, 2 UTF-16 code units, 4 UTF-8 bytes

describe("password hashing", () => {
  it("produces a bcrypt hash, never the plain text", async () => {
    const hash = await hashPassword("safePass123");
    assert.notEqual(hash, "safePass123");
    assert.match(hash, new RegExp(`^\\$2[aby]\\$${SALT_ROUNDS}\\$`));
  });

  it("uses a random salt, so equal passwords get different hashes", async () => {
    assert.notEqual(await hashPassword("safePass123"), await hashPassword("safePass123"));
  });

  it("verifies the correct password and rejects a wrong one", async () => {
    const hash = await hashPassword("safePass123");
    assert.equal(await verifyPassword("safePass123", hash), true);
    assert.equal(await verifyPassword("wrongPass123", hash), false);
  });
});

describe("bcrypt 72-byte limit (measured in UTF-8 bytes, not characters)", () => {
  it("counts bytes, not characters or string.length", () => {
    assert.equal(passwordByteLength("a".repeat(72)), 72);
    assert.equal(passwordByteLength("é"), 2);
    assert.equal(passwordByteLength(EMOJI), 4);
    assert.equal(EMOJI.repeat(19).length, 38, "string.length would wrongly say 38");
    assert.equal(passwordByteLength(EMOJI.repeat(19)), 76);
  });

  for (const [label, password, tooLong] of [
    ["72 ASCII characters", "a".repeat(72), false],
    ["73 ASCII characters", "a".repeat(73), true],
    ["18 emoji (72 bytes)", EMOJI.repeat(18), false],
    ["19 emoji (only 19 characters, but 76 bytes)", EMOJI.repeat(19), true],
    ["36 'é' (72 bytes)", "é".repeat(36), false],
    ["37 'é' (37 characters, 74 bytes)", "é".repeat(37), true],
    ["Devanagari, 24 characters (72 bytes)", "पासवर्ड".repeat(3) + "स".repeat(3), false],
  ]) {
    it(`${tooLong ? "flags" : "allows"} ${label}`, () => {
      assert.equal(exceedsBcryptLimit(password), tooLong);
    });
  }

  it("refuses to hash a password over the limit instead of truncating it", () => {
    assert.throws(() => hashPassword(EMOJI.repeat(19)), /exceeds 72 bytes/);
  });

  it("blocks the truncation attack: '<72-byte password>' + extra text must not log in", async () => {
    const password = `${"Ab1".repeat(23)}xyz`; // exactly 72 bytes
    assert.equal(passwordByteLength(password), MAX_PASSWORD_BYTES);
    const hash = await hashPassword(password);

    // Raw bcrypt silently ignores everything after byte 72...
    assert.equal(await bcrypt.compare(`${password}ANYTHING`, hash), true);
    // ...our verifyPassword does not.
    assert.equal(await verifyPassword(`${password}ANYTHING`, hash), false);
    assert.equal(await verifyPassword(password, hash), true);
  });

  it("accepts multibyte passwords right up to the limit", async () => {
    const password = `Aa1${EMOJI.repeat(17)}x`; // 3 + 68 + 1 = 72 bytes
    assert.equal(passwordByteLength(password), 72);
    assert.equal(await verifyPassword(password, await hashPassword(password)), true);
  });
});
