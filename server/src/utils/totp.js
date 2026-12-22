import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/*
 * Time-based one-time passwords (RFC 6238, with HOTP from RFC 4226) as used by
 * authenticator apps: HMAC-SHA1, 6 digits, a new code every 30 seconds.
 * Written against the RFC directly; tests check the RFC's own test vectors.
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;

/** Base32 (RFC 4648, no padding): how authenticator apps expect the secret. */
export const base32Encode = (buffer) => {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
};

export const base32Decode = (text) => {
  const clean = String(text).toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) throw new Error("Invalid base32 character");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
};

/** A new random secret (160 bits, as RFC 4226 recommends), base32-encoded. */
export const generateTotpSecret = () => base32Encode(randomBytes(20));

/** The 30-second time step a moment falls in. */
export const timeStep = (date = new Date()) => Math.floor(date.getTime() / 1000 / TOTP_PERIOD_SECONDS);

/** The HOTP code for one counter value (RFC 4226 section 5.3). */
export const hotp = (secret, counter, { digits = TOTP_DIGITS, algorithm = "sha1" } = {}) => {
  const key = Buffer.isBuffer(secret) ? secret : base32Decode(secret);
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac(algorithm, key).update(message).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return String(binary).padStart(digits, "0");
};

export const totp = (secret, date = new Date(), options) => hotp(secret, timeStep(date), options);

const sameCode = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Checks a code against the current step and one step either side (allowing
 * for clock drift). Returns the matching step, or null. A step at or before
 * `afterStep` is refused, so a code that was already used can't be replayed.
 */
export const verifyTotp = (secret, code, { now = new Date(), window = 1, afterStep = -1 } = {}) => {
  const candidate = String(code ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(candidate)) return null;
  const current = timeStep(now);
  for (let step = current - window; step <= current + window; step += 1) {
    if (step > afterStep && sameCode(hotp(secret, step), candidate)) return step;
  }
  return null;
};

/** The otpauth:// link authenticator apps read (from a QR code or a tap on a phone). */
export const otpauthUrl = ({ secret, accountName, issuer = "ResQLearn" }) => {
  const label = encodeURIComponent(`${issuer}:${accountName}`);
  const params = new URLSearchParams({ secret, issuer, algorithm: "SHA1", digits: String(TOTP_DIGITS), period: String(TOTP_PERIOD_SECONDS) });
  return `otpauth://totp/${label}?${params.toString()}`;
};
