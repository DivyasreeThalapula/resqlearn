import bcrypt from "bcrypt";

// Cost factor: each +1 doubles the work needed to hash (and to brute-force).
export const SALT_ROUNDS = 12;

// bcrypt only reads the first 72 BYTES of a password and silently ignores the
// rest. Bytes, not characters: "é" is 2 bytes in UTF-8 and "😀" is 4, so the
// limit must be measured with Buffer.byteLength, never string.length.
export const MAX_PASSWORD_BYTES = 72;

export const passwordByteLength = (password) => Buffer.byteLength(password, "utf8");

export const exceedsBcryptLimit = (password) => passwordByteLength(password) > MAX_PASSWORD_BYTES;

export const hashPassword = (plainPassword) => {
  if (exceedsBcryptLimit(plainPassword)) {
    // Validation should already have rejected this; never hash a truncated password.
    throw new Error(`Password exceeds ${MAX_PASSWORD_BYTES} bytes`);
  }
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
};

export const verifyPassword = async (plainPassword, passwordHash) => {
  // No stored password can be longer than the limit, so a longer attempt can
  // never be correct. Rejecting it stops bcrypt from matching on just the
  // first 72 bytes (e.g. "<real password>anything" would otherwise succeed).
  if (exceedsBcryptLimit(plainPassword)) return false;
  return bcrypt.compare(plainPassword, passwordHash);
};

// A hash to compare against when no user matches an email, so a failed login
// takes about the same time whether or not the account exists.
let dummyHashPromise;
export const getDummyPasswordHash = () => {
  dummyHashPromise ??= bcrypt.hash("resqlearn-timing-safe-placeholder", SALT_ROUNDS);
  return dummyHashPromise;
};
