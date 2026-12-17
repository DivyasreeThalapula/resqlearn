import mongoose from "mongoose";

let listenersAttached = false;

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on("disconnected", () => console.warn("MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => console.log("MongoDB reconnected"));
  mongoose.connection.on("error", (error) => console.error("MongoDB error:", error.message));
};

export const connectDB = async (uri) => {
  attachConnectionListeners();
  const connection = await mongoose.connect(uri);
  console.log(`MongoDB connected: ${connection.connection.host}`);
  return connection;
};

export const disconnectDB = async () => {
  // Only close an open connection. Mongoose cannot cancel an in-progress
  // connection attempt (closing would hang until it times out), and there is
  // nothing to clean up in that case, so exiting the process is enough.
  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) {
    await mongoose.connection.close();
    console.log("MongoDB connection closed");
  }
};
