import jwt from "jsonwebtoken";
import config from "../../config/env.js";

const ALGORITHM = "HS256";
const ISSUER = "resqlearn-api";
const AUDIENCE = "resqlearn-web";

/**
 * The token only carries the user's ID (`sub`) and session version (`ver`).
 * Role, institution and account status are always re-read from the database,
 * so changes apply immediately and the browser can never claim a role it
 * doesn't have. Raising the user's `tokenVersion` ends every session signed
 * with an older version.
 */
export const signAccessToken = (userId, tokenVersion = 0) =>
  jwt.sign({ ver: tokenVersion }, config.jwtSecret, {
    algorithm: ALGORITHM,
    subject: String(userId),
    issuer: ISSUER,
    audience: AUDIENCE,
    expiresIn: config.auth.tokenTtlSeconds,
  });

/** Returns the decoded payload, or throws if the token is invalid or expired. */
export const verifyAccessToken = (token) =>
  jwt.verify(token, config.jwtSecret, {
    algorithms: [ALGORITHM],
    issuer: ISSUER,
    audience: AUDIENCE,
  });
