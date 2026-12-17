// env.js is imported first so invalid configuration stops the process
// before anything else runs.
import config from "./config/env.js";
import http from "node:http";
import createApp from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

let server;
let isShuttingDown = false;

const shutdown = async (reason, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${reason} received, shutting down gracefully...`);

  // If cleanup hangs, force the process to exit.
  setTimeout(() => {
    console.error("Graceful shutdown timed out, forcing exit");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  try {
    if (server?.listening) {
      // Stop accepting new connections and let in-flight requests finish.
      const closed = new Promise((resolve) => server.close(resolve));
      server.closeIdleConnections();
      await closed;
      console.log("HTTP server closed");
    }
    await disconnectDB();
  } catch (error) {
    console.error("Error during shutdown:", error);
    exitCode = 1;
  }

  process.exit(exitCode);
};

const start = async () => {
  await connectDB(config.mongoUri);

  server = http.createServer(createApp());

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      console.error(`Port ${config.port} is already in use. Stop the other process or change PORT.`);
    } else {
      console.error("HTTP server error:", error);
    }
    shutdown("Server error", 1);
  });

  server.listen(config.port, () => {
    console.log(`ResQLearn API running at http://localhost:${config.port} (${config.nodeEnv})`);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
  shutdown("unhandledRejection", 1);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error);
  shutdown("uncaughtException", 1);
});

start().catch(async (error) => {
  console.error("Failed to start server:", error.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
