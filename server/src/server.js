// env.js is imported first so invalid configuration stops the process
// before anything else runs.
import config from "./config/env.js";
import http from "node:http";
import createApp from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { logger } from "./config/logger.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

let server;
let isShuttingDown = false;

const shutdown = async (reason, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info(`${reason} received, shutting down gracefully...`);

  // If cleanup hangs, force the process to exit.
  setTimeout(() => {
    logger.error("Graceful shutdown timed out, forcing exit");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  try {
    if (server?.listening) {
      // Stop accepting new connections and let in-flight requests finish.
      const closed = new Promise((resolve) => server.close(resolve));
      server.closeIdleConnections();
      await closed;
      logger.info("HTTP server closed");
    }
    await disconnectDB();
  } catch (error) {
    logger.error({ err: error }, "Error during shutdown");
    exitCode = 1;
  }

  process.exit(exitCode);
};

const start = async () => {
  // In production indexes are built during deployment (npm run db:indexes),
  // not by Mongoose on first use.
  await connectDB(config.mongoUri, { autoIndex: !config.isProduction });

  server = http.createServer(createApp());

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      logger.error(`Port ${config.port} is already in use. Stop the other process or change PORT.`);
    } else {
      logger.error({ err: error }, "HTTP server error");
    }
    shutdown("Server error", 1);
  });

  server.listen(config.port, () => {
    logger.info(`ResQLearn API running at http://localhost:${config.port} (${config.nodeEnv})`);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Unhandled promise rejection");
  shutdown("unhandledRejection", 1);
});

process.on("uncaughtException", (error) => {
  logger.fatal({ err: error }, "Uncaught exception");
  shutdown("uncaughtException", 1);
});

start().catch(async (error) => {
  logger.fatal({ err: error }, "Failed to start server");
  await disconnectDB().catch(() => {});
  process.exit(1);
});
