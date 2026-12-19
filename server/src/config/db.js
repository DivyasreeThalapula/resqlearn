import mongoose from "mongoose";
import { logger } from "./logger.js";

let listenersAttached = false;

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => logger.info("MongoDB reconnected"));
  mongoose.connection.on("error", (error) => logger.error({ err: error }, "MongoDB error"));
};

/**
 * Connects Mongoose. `options.autoIndex: false` (used in production) stops
 * Mongoose from building indexes on first use; production indexes are built
 * during deployment by `npm run db:indexes` instead.
 */
export const connectDB = async (uri, { autoIndex = true } = {}) => {
  attachConnectionListeners();
  const connection = await mongoose.connect(uri, { autoIndex });
  logger.info(`MongoDB connected: ${connection.connection.host}`);
  return connection;
};

export const disconnectDB = async () => {
  // Only close an open connection. Mongoose cannot cancel an in-progress
  // connection attempt (closing would hang until it times out), and there is
  // nothing to clean up in that case, so exiting the process is enough.
  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) {
    await mongoose.connection.close();
    logger.info("MongoDB connection closed");
  }
};

const READY_TIMEOUT_MS = 2_000;

/**
 * True when the database is connected and answers a ping within 2 seconds.
 * Used by GET /api/ready. Never throws.
 */
export const isDatabaseReady = async () => {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) return false;
  let timer;
  try {
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => resolve(false), READY_TIMEOUT_MS);
    });
    const ping = mongoose.connection.db
      .admin()
      .ping()
      .then(() => true, () => false);
    return await Promise.race([ping, timeout]);
  } finally {
    clearTimeout(timer);
  }
};
