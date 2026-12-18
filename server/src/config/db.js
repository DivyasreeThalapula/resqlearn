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

export const connectDB = async (uri) => {
  attachConnectionListeners();
  const connection = await mongoose.connect(uri);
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
