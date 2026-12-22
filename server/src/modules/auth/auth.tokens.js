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
export const signAccessToken = (userId, tokenVersion = 0, { mfa = false } = {}) =>
  // `mfa: true` records that this session passed two-step sign-in. An account
  // with two-step sign-in on accepts only such sessions (middleware/authenticate.js).
  jwt.sign({ ver: tokenVersion, ...(mfa && { mfa: true }) }, config.jwtSecret, {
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

// ----- Two-step sign-in challenge -----
// Between a correct password and a correct code the browser holds only this
// short-lived token. Its own audience means it can never be used as a session.
const MFA_AUDIENCE = "resqlearn-mfa-challenge";
export const MFA_CHALLENGE_TTL_SECONDS = 5 * 60;

export const signMfaChallengeToken = (userId, tokenVersion = 0) =>
  jwt.sign({ ver: tokenVersion }, config.jwtSecret, {
    algorithm: ALGORITHM,
    subject: String(userId),
    issuer: ISSUER,
    audience: MFA_AUDIENCE,
    expiresIn: MFA_CHALLENGE_TTL_SECONDS,
  });

export const verifyMfaChallengeToken = (token) =>
  jwt.verify(token, config.jwtSecret, { algorithms: [ALGORITHM], issuer: ISSUER, audience: MFA_AUDIENCE });
