import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";
import { logger as defaultLogger, requestLogOptions } from "./config/logger.js";
import config from "./config/env.js";
import { isDatabaseReady } from "./config/db.js";
import { createApiLimiter } from "./middleware/rateLimiters.js";
import notFound from "./middleware/notFound.js";
import { createClientHandler } from "./middleware/serveClient.js";
import errorHandler from "./middleware/errorHandler.js";
import createAuthRouter from "./modules/auth/auth.routes.js";
import createInstitutionRouter from "./modules/institutions/institution.routes.js";
import {
  createClassJoinRouter,
  createInstitutionClassRouter,
} from "./modules/classes/class.routes.js";
import createReportRouter from "./modules/reports/report.routes.js";

import createLearningRouter from "./modules/learning/learning.routes.js";
import createPrivacyRouter from "./modules/privacy/privacy.routes.js";
import createProgressRouter from "./modules/progress/progress.routes.js";
import { createReviewQueueRouter } from "./modules/review/review.routes.js";
import { createQuizAttemptRouter, createQuizRouter } from "./modules/quizzes/quiz.routes.js";
import { createSimulationRouter, createSimulationRunRouter } from "./modules/simulations/simulation.routes.js";
import createUserRouter from "./modules/users/user.routes.js";
import createAssignmentRouter from "./modules/assignments/assignment.routes.js";
import createCertificateRouter from "./modules/certificates/certificate.routes.js";
import createLearnerHomeRouter from "./modules/learner/learnerHome.routes.js";
import { createPreparednessRouter } from "./modules/preparedness/preparedness.routes.js";
import { createAuditLogRouter } from "./modules/audit/auditLog.routes.js";


// The production build of the web app (npm run build).
export const DEFAULT_CLIENT_DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/dist");

// Media the web app may show in lessons (see client/src/features/learning/media.js):
// images and video files from any HTTPS site, and YouTube/Vimeo players.
const contentSecurityPolicy = {
  directives: {
    "img-src": ["'self'", "data:", "https:"],
    "media-src": ["'self'", "https:"],
    "frame-src": ["https://www.youtube-nocookie.com", "https://player.vimeo.com"],
  },
};

/**
 * Builds the Express application without starting a server or touching the
 * database, so it can be reused by server.js and by automated tests.
 *
 * `options.logger` lets tests capture the logs.
 * `options.rateLimits` lets tests use different limits; production code
 * should rely on the defaults.
 * `options.clientDist` is the folder of the built web app to serve; by default
 * client/dist in production and nothing otherwise (Vite serves it in development).
 * `options.checkReadiness` lets tests replace the database check of /api/ready.
 * `options.publicRegistration` lets tests override PUBLIC_REGISTRATION.
 */
const createApp = ({
  rateLimits = {},
  logger = defaultLogger,
  clientDist = config.isProduction ? DEFAULT_CLIENT_DIST : null,
  checkReadiness = isDatabaseReady,
  publicRegistration,
} = {}) => {
  const app = express();

  // First, so every response (including 404 and 429) gets an X-Request-Id and is logged.
  app.use(pinoHttp(requestLogOptions(logger)));

  // Needed behind a hosting proxy so rate limiting sees real client IPs.
  app.set("trust proxy", config.trustProxy);

  // Security headers
  app.use(helmet({ contentSecurityPolicy }));

  // Only our frontend may call the API from a browser, and `credentials`
  // allows the browser to send the HTTP-only auth cookie.
  app.use(cors({ origin: config.clientUrl, credentials: true, exposedHeaders: ["X-Request-Id"] }));

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.use("/api/assignments", createAssignmentRouter());
  app.use("/api/certificates", createCertificateRouter());
  app.use("/api/learner", createLearnerHomeRouter());
  app.use("/api/preparedness", createPreparednessRouter());
  app.use("/api/audit-logs", createAuditLogRouter());

  // `rateLimits.api` (tests) sets both the per-user and the per-IP limit.
  // API responses hold personal data: no browser, proxy or service worker may
  // store them (issue #15). Routes that are safe to cache can override this.
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  app.use(
    "/api",
    createApiLimiter({
      user: rateLimits.user ?? rateLimits.api,
      anonymous: rateLimits.anonymous ?? rateLimits.api,
    })
  );

  app.get("/api/health", (req, res) => {
    res.status(200).json({
      success: true,
      message: "ResQLearn API is running!",
      timestamp: new Date().toISOString(),
    });
  });

  // Readiness: can the API serve requests right now (is the database reachable)?
  // Separate from /api/health, which only says the process is up.
  app.get("/api/ready", async (req, res) => {
    const ready = await checkReadiness();
    res.status(ready ? 200 : 503).json({
      success: ready,
      status: ready ? "ready" : "unavailable",
      checks: { database: ready ? "up" : "down" },
      timestamp: new Date().toISOString(),
    });
  });

  app.use(
    "/api/auth",
    createAuthRouter({
      loginLimit: rateLimits.login,
      registerLimit: rateLimits.register,
      passwordChangeLimit: rateLimits.passwordChange,
      forgotPasswordLimit: rateLimits.forgotPassword,
      emailLinkLimit: rateLimits.emailLink,
      emailResendLimit: rateLimits.emailResend,
      mfaLimit: rateLimits.mfa,
      ...(publicRegistration && { publicRegistration }),
    })
  );

  app.use("/api/privacy", createPrivacyRouter());

  // Classes first: the institutions router's `/:id` (admins only) also matches
  // `/:id/classes/...` as a prefix and would refuse teachers before the class
  // router, which lets teachers read their own classes, is reached.
  app.use("/api/institutions/:id/classes", createInstitutionClassRouter());
  app.use("/api/institutions", createInstitutionRouter());
  app.use("/api/reports", createReportRouter());
  app.use("/api/classes", createClassJoinRouter({ joinLimit: rateLimits.joinCode }));

  app.use("/api/users", createUserRouter());
  app.use("/api/modules", createLearningRouter());
  app.use("/api/progress", createProgressRouter());
  app.use("/api/quizzes", createQuizRouter());
  app.use("/api/quiz-attempts", createQuizAttemptRouter());
  app.use("/api/simulations", createSimulationRouter());
  app.use("/api/simulation-runs", createSimulationRunRouter());
  app.use("/api/reviews", createReviewQueueRouter());

  if (clientDist) {
    const clientHandler = createClientHandler(clientDist);
    if (clientHandler) {
      app.use(clientHandler);
    } else {
      logger.warn(`Web app not found in ${clientDist}; run "npm run build" to serve it from the API.`);
    }
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

export default createApp;
