import mongoose from "mongoose";

/**
 * Runs `work(session)` inside a MongoDB transaction: either every write in it
 * is saved, or none is. Retries automatically on temporary conflicts.
 * Only call it when supportsTransactions() is true.
 */
export const withTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

/**
 * Transactions need a replica set (it reports `setName`) or a sharded cluster
 * (mongos reports msg "isdbgrid"). MongoDB Atlas is always one of these; a
 * basic standalone local server is neither. `hello` is MongoDB's documented
 * server-description command.
 */
export const topologySupportsTransactions = (hello) =>
  Boolean(hello?.setName) || hello?.msg === "isdbgrid";

/** Asks the connected server whether it can run transactions. */
export const supportsTransactions = async (connection = mongoose.connection) =>
  topologySupportsTransactions(await connection.db.admin().command({ hello: 1 }));
