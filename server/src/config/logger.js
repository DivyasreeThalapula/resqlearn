import { randomUUID } from "node:crypto";
import pino from "pino";
import config from "./env.js";

/*
 * One structured logger for the whole API. Request and response BODIES are
 * never logged (see requestLogOptions), and these paths are removed in case a
 * header or object containing them is ever passed to the logger.
 */
export const REDACT_PATHS = [
  "req.headers.cookie",
  "req.headers.authorization",
  'res.headers["set-cookie"]',
  "*.password",
  "*.currentPassword",
  "*.newPassword",
  "*.temporaryPassword",
  "*.token",
];

/**
 * `destination` lets tests capture output in memory. Without one, development
 * logs are printed as readable text (pino-pretty) and every other environment
 * gets one JSON object per line, which hosting platforms can search.
 */
export const createLogger = ({ level = config.logLevel, destination } = {}) => {
  const options = { level, redact: { paths: REDACT_PATHS, censor: "[REDACTED]" } };
  if (!destination && config.nodeEnv === "development") {
    options.transport = {
      target: "pino-pretty",
      options: { translateTime: "SYS:HH:MM:ss", ignore: "pid,hostname" },
    };
  }
  return destination ? pino(options, destination) : pino(options);
};

export const logger = createLogger();

// An ID supplied by a proxy or client is reused only if it is short and plain,
// so it can't be used to inject text into the logs.
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;
export const isValidRequestId = (value) => typeof value === "string" && REQUEST_ID_PATTERN.test(value);

const PROBE_URLS = new Set(["/api/health", "/api/ready"]);

/** Options for pino-http: request IDs, levels, and what each request log contains. */
export const requestLogOptions = (log) => ({
  logger: log,
  genReqId: (req, res) => {
    const incoming = req.headers["x-request-id"];
    const id = isValidRequestId(incoming) ? incoming : randomUUID();
    res.setHeader("X-Request-Id", id);
    return id;
  },
  customLogLevel: (req, res, error) => {
    if (error || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },
  // Health and readiness probes run every few seconds; logging them is noise.
  autoLogging: { ignore: (req) => PROBE_URLS.has(req.url) },
  // Only these fields are logged: no headers (cookies, tokens), no IP address,
  // no request or response body.
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, url: req.url }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
});
