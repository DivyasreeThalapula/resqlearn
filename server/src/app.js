import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import config from "./config/env.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";

/**
 * Builds the Express application without starting a server or touching the
 * database, so it can be reused by server.js and by automated tests.
 */
const createApp = () => {
  const app = express();

  // Needed behind a hosting proxy so rate limiting sees real client IPs.
  app.set("trust proxy", config.trustProxy);

  // Security headers
  app.use(helmet());

  // Only our frontend may call the API from a browser. `credentials` lets the
  // browser send the HTTP-only auth cookie that will be added in Phase 1.
  app.use(cors({ origin: config.clientUrl, credentials: true }));

  app.use(express.json({ limit: "1mb" }));

  app.use(
    "/api",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 100,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { success: false, message: "Too many requests, please try again later" },
    })
  );

  app.get("/api/health", (req, res) => {
    res.status(200).json({
      success: true,
      message: "ResQLearn API is running!",
      timestamp: new Date().toISOString(),
    });
  });

  // Feature routers (auth, users, ...) will be mounted here in later phases.

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

export default createApp;
