import jwt from "jsonwebtoken";
import config from "../../config/env.js";

const ALGORITHM = "HS256";
const ISSUER = "resqlearn-api";
const AUDIENCE = "resqlearn-web";

/**
 * The token only carries the user's ID (`sub`). Role, institution and account
 * status are always re-read from the database, so changes apply immediately
 * and the browser can never claim a role it doesn't have.
 */
export const signAccessToken = (userId) =>
  jwt.sign({}, config.jwtSecret, {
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
