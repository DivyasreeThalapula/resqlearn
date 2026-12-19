/**
 * Builds the database indexes defined in the Mongoose models. Run it during
 * every deployment (render.yaml does), after changing an index, or once on a
 * new database:
 *
 *   npm run db:indexes --prefix server
 *
 * It only creates missing indexes and never drops anything. Indexes in the
 * database that no model defines any more are listed so someone can review
 * and remove them by hand.
 */
import config from "../src/config/env.js";
import { connectDB, disconnectDB } from "../src/config/db.js";
import { syncIndexes } from "../src/config/indexes.js";

const main = async () => {
  await connectDB(config.mongoUri, { autoIndex: false });
  for (const { collection, unknownIndexes } of await syncIndexes()) {
    console.log(`${collection}: indexes up to date`);
    if (unknownIndexes.length) {
      console.warn(`  Not defined in the model (left in place, review by hand): ${unknownIndexes.join(", ")}`);
    }
  }
};

main()
  .then(() => console.log("Index sync finished."))
  .catch((error) => {
    console.error(`Index sync failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
