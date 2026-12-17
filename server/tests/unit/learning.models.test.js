import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import LearningModule from "../../src/modules/learning/learningModule.model.js";
import Lesson from "../../src/modules/learning/lesson.model.js";

// Validation runs in memory; no database connection is needed.
const userId = new mongoose.Types.ObjectId();
const moduleData = {
  title: "Fire  Safety",
  description: "Preventing and escaping fires at school.",
  category: "fire",
  difficulty: "beginner",
  estimatedDuration: 20,
  createdBy: userId,
  updatedBy: userId,
};
const invalidPaths = async (doc) => {
  try {
    await doc.validate();
    return [];
  } catch (error) {
    return Object.keys(error.errors).sort();
  }
};

describe("LearningModule ownership rules (model level)", () => {
  it("a global module has no institution", async () => {
    assert.deepEqual(await invalidPaths(new LearningModule({ ...moduleData, scope: "global" })), []);
    assert.deepEqual(
      await invalidPaths(new LearningModule({ ...moduleData, scope: "global", institution: new mongoose.Types.ObjectId() })),
      ["institution"]
    );
  });

  it("an institution module must have an institution", async () => {
    assert.deepEqual(await invalidPaths(new LearningModule({ ...moduleData, scope: "institution" })), ["institution"]);
    assert.deepEqual(
      await invalidPaths(new LearningModule({ ...moduleData, scope: "institution", institution: new mongoose.Types.ObjectId() })),
      []
    );
  });

  it("starts as a draft, stores a lower-case title key and rejects bad values", async () => {
    const module = new LearningModule({ ...moduleData, scope: "global" });
    await module.validate();
    assert.equal(module.status, "draft");
    assert.equal(module.titleKey, "fire safety");
    assert.equal(module.toJSON().titleKey, undefined);
    assert.deepEqual(
      await invalidPaths(new LearningModule({ ...moduleData, scope: "global", category: "volcano", estimatedDuration: 2.5, thumbnailUrl: "http://x.org/a.png" })),
      ["category", "estimatedDuration", "thumbnailUrl"]
    );
  });
});

describe("Lesson model", () => {
  const base = { module: new mongoose.Types.ObjectId(), title: "Escape routes", order: 1, estimatedDuration: 5 };

  it("enforces media for each content type", async () => {
    assert.deepEqual(await invalidPaths(new Lesson({ ...base, contentType: "text", content: "Know two ways out." })), []);
    assert.deepEqual(await invalidPaths(new Lesson({ ...base, contentType: "text" })), ["content"]);
    assert.deepEqual(await invalidPaths(new Lesson({ ...base, contentType: "video", videoUrl: "https://evil.example/x" })), ["videoUrl"]);
    assert.deepEqual(await invalidPaths(new Lesson({ ...base, contentType: "mixed", content: "Text" })), ["imageUrl"]);
  });

  it("needs a whole-number order of at least 1", async () => {
    assert.deepEqual(await invalidPaths(new Lesson({ ...base, contentType: "text", content: "x", order: 0 })), ["order"]);
    assert.deepEqual(await invalidPaths(new Lesson({ ...base, contentType: "text", content: "x", order: 1.5 })), ["order"]);
  });
});
