import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import config from "../config/env.js";

/*
 * Encrypts small secrets (authenticator keys) before they are stored, with
 * AES-256-GCM and MFA_ENCRYPTION_KEY. A database copy alone is not enough to
 * generate anyone's codes. Format: "v1.<iv>.<tag>.<ciphertext>" (base64url).
 */

const VERSION = "v1";

export const encryptSecret = (plaintext, key = config.mfa.encryptionKey) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(String(plaintext), "utf8"), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), ciphertext].map((part) => (Buffer.isBuffer(part) ? part.toString("base64url") : part)).join(".");
};

/** Throws if the value was changed or the key is wrong (GCM authentication). */
export const decryptSecret = (stored, key = config.mfa.encryptionKey) => {
  const [version, iv, tag, ciphertext] = String(stored).split(".");
  if (version !== VERSION || !iv || !tag || !ciphertext) throw new Error("Unrecognised encrypted secret");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
};
