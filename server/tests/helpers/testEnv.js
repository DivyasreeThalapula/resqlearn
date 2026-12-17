// Must be the FIRST import in every test file: the app reads its configuration
// when it is first imported. Tests never read the real server/.env.
export const TEST_JWT_SECRET = "test-only-jwt-secret-not-used-anywhere-else";

Object.assign(process.env, {
  NODE_ENV: "test",
  PORT: "5001",
  CLIENT_URL: "http://localhost:5173",
  // Placeholder only: integration tests connect to an in-memory MongoDB instead.
  MONGODB_URI: "mongodb://127.0.0.1:27017/resqlearn-test-placeholder",
  JWT_SECRET: TEST_JWT_SECRET,
  JWT_EXPIRES_IN_HOURS: "1",
  COOKIE_SAME_SITE: "lax",
  TRUST_PROXY: "0",
});
