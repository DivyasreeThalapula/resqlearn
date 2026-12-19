import { models as allModels } from "../models.js";

/**
 * Creates every index the models define that the database does not have yet.
 * Never drops anything: indexes no model defines are only reported.
 * Returns [{ collection, unknownIndexes }] in model order.
 */
export const syncIndexes = async (models = allModels) => {
  const report = [];
  for (const model of models) {
    await model.createCollection().catch((error) => {
      // 48 = NamespaceExists: the collection is already there.
      if (error.code !== 48) throw error;
    });
    await model.createIndexes();
    const { toDrop } = await model.diffIndexes();
    report.push({
      collection: model.collection.collectionName,
      unknownIndexes: toDrop.filter((name) => name !== "_id_"),
    });
  }
  return report;
};
