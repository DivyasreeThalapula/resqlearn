import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

// Load server/.env (if present) regardless of the directory the process was
// started from. In production, variables usually come from the host instead,
// and dotenv never overrides variables that are already set.
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
dotenv.config({ path: path.join(serverRoot, ".env"), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_URL: z.url().default("http://localhost:5173"),
  MONGODB_URI: z
    .string()
    .trim()
    .regex(/^mongodb(\+srv)?:\/\//, "must start with mongodb:// or mongodb+srv://"),
  JWT_SECRET: z.string().min(32, "must be at least 32 characters long"),
  // Number of reverse proxies in front of the app (0 locally, usually 1 when hosted).
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

const parsed = envSchema.safeParse(process.env);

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

const config = Object.freeze({
  nodeEnv: env.NODE_ENV,
  isProduction: env.NODE_ENV === "production",
  port: env.PORT,
  clientUrl: env.CLIENT_URL,
  mongoUri: env.MONGODB_URI,
  jwtSecret: env.JWT_SECRET,
  trustProxy: env.TRUST_PROXY,
});

export default config;
