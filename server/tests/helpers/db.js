import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

let mongod;

/** Starts a throwaway MongoDB in memory and connects Mongoose to it. */
export const startTestDb = async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  // Build indexes (e.g. the unique email index) before tests run.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
};

export const clearTestDb = async () => {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({}))
  );
};

export const stopTestDb = async () => {
  await mongoose.disconnect();
  await mongod?.stop();
};
