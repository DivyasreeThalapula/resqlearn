import "../helpers/testEnv.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import createApp from "../../src/app.js";
import { isDatabaseReady } from "../../src/config/db.js";
import { syncIndexes } from "../../src/config/indexes.js";
import { models } from "../../src/models.js";
import User from "../../src/modules/users/user.model.js";
import { startTestDb, stopTestDb } from "../helpers/db.js";
import { startTestServer } from "../helpers/http.js";

describe("deployment checks with a real database", () => {
  before(() => startTestDb());
  after(() => stopTestDb());

  it("/api/ready answers 200 when connected to the database", async () => {
    assert.equal(await isDatabaseReady(), true);
    const server = await startTestServer(createApp());
    try {
      const res = await server.request("GET", "/api/ready");
      assert.equal(res.status, 200);
      assert.deepEqual(res.body.checks, { database: "up" });
    } finally {
      await server.close();
    }
  });

  it("the index sync covers every collection and rebuilds a missing index", async () => {
    await User.collection.dropIndex("email_1");
    assert.equal((await User.collection.indexes()).some((index) => index.name === "email_1"), false);

    const report = await syncIndexes();
    assert.deepEqual(
      report.map((entry) => entry.collection),
      models.map((model) => model.collection.collectionName)
    );
    const email = (await User.collection.indexes()).find((index) => index.name === "email_1");
    assert.equal(email?.unique, true);
  });

  it("reports indexes no model defines but never drops them", async () => {
    await User.collection.createIndex({ name: 1 }, { name: "legacy_name_1" });
    const report = await syncIndexes([User]);
    assert.deepEqual(report, [{ collection: "users", unknownIndexes: ["legacy_name_1"] }]);
    assert.ok((await User.collection.indexes()).some((index) => index.name === "legacy_name_1"));
    await User.collection.dropIndex("legacy_name_1");
  });

  it("is safe to run twice", async () => {
    const first = await syncIndexes();
    const second = await syncIndexes();
    assert.deepEqual(second, first);
    assert.ok(second.every((entry) => entry.unknownIndexes.length === 0));
  });

  it("leaves the shared connection open for the other tests", () => {
    assert.equal(mongoose.connection.readyState, mongoose.ConnectionStates.connected);
  });
});
