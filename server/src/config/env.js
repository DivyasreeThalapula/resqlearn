import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { hkdfSync } from "node:crypto";
import { z } from "zod";

// Load server/.env (if present) regardless of the directory the process was
// started from. In production, variables usually come from the host instead,
// and dotenv never overrides variables that are already set.
// Automated tests set their own variables and never read the real .env file.
if (process.env.NODE_ENV !== "test") {
  const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  dotenv.config({ path: path.join(serverRoot, ".env"), quiet: true });
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5001),
  CLIENT_URL: z.url().default("http://localhost:5173"),
  MONGODB_URI: z
    .string()
    .trim()
    .regex(/^mongodb(\+srv)?:\/\//, "must start with mongodb:// or mongodb+srv://"),
  JWT_SECRET: z.string().min(32, "must be at least 32 characters long"),
  // How long a login session lasts before the user must log in again.
  JWT_EXPIRES_IN_HOURS: z.coerce.number().int().min(1).max(720).default(24),
  // "lax" suits a frontend and API on the same site (the default setup).
  // Use "none" only if they are deployed on different sites; it forces Secure cookies.
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  // Number of reverse proxies in front of the app (0 locally, usually 1 when hosted).
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Rate limits (see README "Rate limits"). Signed-in requests are counted per
  // user, signed-out requests per IP address.
  RATE_LIMIT_USER_PER_15MIN: z.coerce.number().int().min(1).default(300),
  RATE_LIMIT_ANON_PER_15MIN: z.coerce.number().int().min(1).default(300),
  RATE_LIMIT_LOGIN_FAILURES_PER_15MIN: z.coerce.number().int().min(1).default(10),
  RATE_LIMIT_REGISTER_PER_HOUR: z.coerce.number().int().min(1).default(50),
  // fatal | error | warn | info | debug | trace | silent. Tests default to silent.
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).optional(),
  // Privacy (see PRIVACY.md). These defaults are placeholders until a privacy
  // adviser confirms them.
  // Who may create their own account: adults_only (confirm 18 or over) | closed.
  PUBLIC_REGISTRATION: z.enum(["adults_only", "closed"]).default("adults_only"),
  // Days a deactivated account is kept before `npm run privacy:retention` anonymises it.
  DEACTIVATED_ACCOUNT_RETENTION_DAYS: z.coerce.number().int().min(30).max(3650).default(365),
  // true: students under 18 (or of unknown age) in an institution can't use the
  // app until an admin records their parent's or guardian's consent.
  REQUIRE_GUARDIAN_CONSENT: z
    .enum(["true", "false"], { error: "must be true or false" })
    .default("false")
    .transform((value) => value === "true"),
  // Email (see README "Email"). No provider is chosen yet (decision D8):
  // mock = keep messages in memory (development and tests only);
  // disabled = send nothing (the default in production until D8 is decided).
  EMAIL_ADAPTER: z.enum(["mock", "disabled"]).optional(),
  EMAIL_FROM: z.string().trim().min(3).max(200).default("ResQLearn <no-reply@resqlearn.invalid>"),
  // Two-step sign-in: 32 random bytes, base64-encoded, used to encrypt
  // authenticator secrets (AES-256-GCM). Required in production.
  MFA_ENCRYPTION_KEY: z
    .string()
    .trim()
    .refine((value) => Buffer.from(value, "base64").length === 32, "must be 32 bytes, base64-encoded")
    .optional(),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === "production" && data.EMAIL_ADAPTER === "mock") {
    ctx.addIssue({ code: "custom", path: ["EMAIL_ADAPTER"], message: "mock can't be used in production" });
  }
  if (data.NODE_ENV === "production" && !data.MFA_ENCRYPTION_KEY) {
    ctx.addIssue({ code: "custom", path: ["MFA_ENCRYPTION_KEY"], message: "is required in production" });
  }
});

// On Render, RENDER_EXTERNAL_URL is the service's public https://….onrender.com
// address. It is used as CLIENT_URL when CLIENT_URL is not set (the web app is
// served by this server, so they are the same origin).
const rawEnv = { ...process.env };
if (!rawEnv.CLIENT_URL && rawEnv.RENDER_EXTERNAL_URL) rawEnv.CLIENT_URL = rawEnv.RENDER_EXTERNAL_URL;

const parsed = envSchema.safeParse(rawEnv);

if (!parsed.success) {
  // Only variable names and rule messages are printed — never the values.
  console.error("Invalid environment configuration:");
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  }
  console.error("Check server/.env against server/.env.example.");
  process.exit(1);
}

const env = parsed.data;
const isProduction = env.NODE_ENV === "production";

/**
 * Secure (HTTPS-only) is required in production, and always with
 * SameSite=None, which browsers reject without it. Exported for tests.
 */
export const isCookieSecure = ({ isProduction: production, sameSite }) =>
  production || sameSite === "none";

// Outside production, a missing MFA_ENCRYPTION_KEY is derived from JWT_SECRET
// so local setups keep working; production always needs its own key.
const mfaKey = env.MFA_ENCRYPTION_KEY
  ? Buffer.from(env.MFA_ENCRYPTION_KEY, "base64")
  : Buffer.from(hkdfSync("sha256", env.JWT_SECRET, "resqlearn", "mfa-secret-encryption", 32));

const config = Object.freeze({
  nodeEnv: env.NODE_ENV,
  isProduction,
  isTest: env.NODE_ENV === "test",
  port: env.PORT,
  clientUrl: env.CLIENT_URL,
  mongoUri: env.MONGODB_URI,
  jwtSecret: env.JWT_SECRET,
  trustProxy: env.TRUST_PROXY,
  logLevel: env.LOG_LEVEL ?? (env.NODE_ENV === "test" ? "silent" : "info"),
  privacy: Object.freeze({
    publicRegistration: env.PUBLIC_REGISTRATION,
    retentionDays: env.DEACTIVATED_ACCOUNT_RETENTION_DAYS,
    requireGuardianConsent: env.REQUIRE_GUARDIAN_CONSENT,
  }),
  email: Object.freeze({
    adapter: env.EMAIL_ADAPTER ?? (isProduction ? "disabled" : "mock"),
    from: env.EMAIL_FROM,
  }),
  mfa: Object.freeze({
    encryptionKey: mfaKey,
    keyIsDerived: !env.MFA_ENCRYPTION_KEY,
  }),
  rateLimits: Object.freeze({
    user: env.RATE_LIMIT_USER_PER_15MIN,
    anonymous: env.RATE_LIMIT_ANON_PER_15MIN,
    loginFailures: env.RATE_LIMIT_LOGIN_FAILURES_PER_15MIN,
    register: env.RATE_LIMIT_REGISTER_PER_HOUR,
  }),
  auth: Object.freeze({
    tokenTtlSeconds: env.JWT_EXPIRES_IN_HOURS * 60 * 60,
    cookieSameSite: env.COOKIE_SAME_SITE,
    cookieSecure: isCookieSecure({ isProduction, sameSite: env.COOKIE_SAME_SITE }),
  }),
});

export default config;
