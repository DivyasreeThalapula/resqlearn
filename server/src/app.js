import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";
import { logger as defaultLogger, requestLogOptions } from "./config/logger.js";
import config from "./config/env.js";
import { createApiLimiter } from "./middleware/rateLimiters.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";
import createAuthRouter from "./modules/auth/auth.routes.js";
import createInstitutionRouter from "./modules/institutions/institution.routes.js";
import createLearningRouter from "./modules/learning/learning.routes.js";
import createProgressRouter from "./modules/progress/progress.routes.js";
import { createQuizAttemptRouter, createQuizRouter } from "./modules/quizzes/quiz.routes.js";
import createUserRouter from "./modules/users/user.routes.js";

/**
 * Builds the Express application without starting a server or touching the
 * database, so it can be reused by server.js and by automated tests.
 *
 * `options.logger` lets tests capture the logs.
 * `options.rateLimits` lets tests use different limits; production code
 * should rely on the defaults.
 */
const createApp = ({ rateLimits = {}, logger = defaultLogger } = {}) => {
  const app = express();

  // First, so every response (including 404 and 429) gets an X-Request-Id and is logged.
  app.use(pinoHttp(requestLogOptions(logger)));

  // Needed behind a hosting proxy so rate limiting sees real client IPs.
  app.set("trust proxy", config.trustProxy);

  // Security headers
  app.use(helmet());

  // Only our frontend may call the API from a browser, and `credentials`
  // allows the browser to send the HTTP-only auth cookie.
  app.use(cors({ origin: config.clientUrl, credentials: true, exposedHeaders: ["X-Request-Id"] }));

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  // `rateLimits.api` (tests) sets both the per-user and the per-IP limit.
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

  app.use(
    "/api/auth",
    createAuthRouter({
      loginLimit: rateLimits.login,
      registerLimit: rateLimits.register,
      passwordChangeLimit: rateLimits.passwordChange,
    })
  );

  app.use("/api/institutions", createInstitutionRouter());
  app.use("/api/users", createUserRouter());
  app.use("/api/modules", createLearningRouter());
  app.use("/api/progress", createProgressRouter());
  app.use("/api/quizzes", createQuizRouter());
  app.use("/api/quiz-attempts", createQuizAttemptRouter());

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

export default createApp;
