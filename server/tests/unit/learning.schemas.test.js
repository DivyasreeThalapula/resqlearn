import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createLessonSchema,
  createModuleSchema,
  listModulesQuerySchema,
  reorderLessonsSchema,
  superAdminCreateModuleSchema,
  updateLessonSchema,
  updateModuleSchema,
} from "../../src/modules/learning/learning.schemas.js";

const ID = "665f1c2b9a1d4e0012345678";
const validModule = {
  title: "  Earthquake   Safety Basics ",
  description: "What to do before, during and after an earthquake.",
  category: "earthquake",
  difficulty: "beginner",
  estimatedDuration: 30,
};
const fields = (result) => result.error.issues.map((i) => i.path.join(".") || i.keys?.join(","));

describe("module schemas", () => {
  it("normalises the title and accepts a valid module", () => {
    const result = createModuleSchema.safeParse(validModule);
    assert.equal(result.success, true);
    assert.equal(result.data.title, "Earthquake Safety Basics");
  });

  it("normalises category and difficulty spellings", () => {
    const result = createModuleSchema.safeParse({ ...validModule, category: " Industrial Accident ", difficulty: "ADVANCED" });
    assert.equal(result.data.category, "industrial_accident");
    assert.equal(result.data.difficulty, "advanced");
    assert.equal(createModuleSchema.safeParse({ ...validModule, category: "Biological-hazard" }).data.category, "biological_hazard");
  });

  for (const [field, value] of [
    ["category", "volcano"],
    ["difficulty", "expert"],
    ["estimatedDuration", 12.5],
    ["estimatedDuration", 0],
    ["estimatedDuration", "30"],
    ["title", "ab"],
    ["description", "too short"],
    ["thumbnailUrl", "http://example.com/a.png"],
    ["thumbnailUrl", "javascript:alert(1)"],
    ["learningObjectives", ["ok objective", "x"]],
  ]) {
    it(`rejects ${field} = ${JSON.stringify(value)}`, () => {
      assert.deepEqual(fields(createModuleSchema.safeParse({ ...validModule, [field]: value })), [field === "learningObjectives" ? "learningObjectives.1" : field]);
    });
  }

  it("removes repeated learning objectives and caps the list at 10", () => {
    const result = createModuleSchema.safeParse({ ...validModule, learningObjectives: ["Find safe spots", "find  safe spots", "Drop, cover, hold"] });
    assert.deepEqual(result.data.learningObjectives, ["Find safe spots", "Drop, cover, hold"]);
    assert.equal(createModuleSchema.safeParse({ ...validModule, learningObjectives: Array.from({ length: 11 }, (_, i) => `Objective ${i}`) }).success, false);
  });

  it("institution admins can't send scope, institution, status or owners", () => {
    for (const extra of [{ scope: "global" }, { institution: ID }, { status: "published" }, { createdBy: ID }]) {
      assert.equal(createModuleSchema.safeParse({ ...validModule, ...extra }).success, false, Object.keys(extra)[0]);
    }
  });

  it("super admins must pair scope and institution correctly", () => {
    assert.equal(superAdminCreateModuleSchema.safeParse({ ...validModule, scope: "global" }).success, true);
    assert.equal(superAdminCreateModuleSchema.safeParse({ ...validModule, scope: "institution", institution: ID }).success, true);
    assert.deepEqual(fields(superAdminCreateModuleSchema.safeParse({ ...validModule, scope: "institution" })), ["institution"]);
    assert.deepEqual(fields(superAdminCreateModuleSchema.safeParse({ ...validModule, scope: "global", institution: ID })), ["institution"]);
    assert.equal(superAdminCreateModuleSchema.safeParse({ ...validModule, scope: "everyone" }).success, false);
  });

  it("updates need at least one allowed field", () => {
    assert.equal(updateModuleSchema.safeParse({}).success, false);
    assert.equal(updateModuleSchema.safeParse({ difficulty: "Intermediate" }).data.difficulty, "intermediate");
    assert.equal(updateModuleSchema.safeParse({ status: "published" }).success, false);
  });

  it("list query has defaults and rejects bad filters", () => {
    assert.deepEqual(listModulesQuerySchema.parse({}), { page: 1, limit: 12, status: "all" });
    assert.equal(listModulesQuerySchema.parse({ category: "Fire" }).category, "fire");
    for (const query of [{ limit: "51" }, { status: "archived" }, { scope: "public" }, { institution: "nope" }, { sort: "title" }]) {
      assert.equal(listModulesQuerySchema.safeParse(query).success, false, JSON.stringify(query));
    }
  });
});

describe("lesson schemas", () => {
  const text = { title: "Drop, cover and hold", contentType: "text", content: "Get under a sturdy table.", estimatedDuration: 5 };

  it("accepts each content type with the media it needs", () => {
    for (const lesson of [
      text,
      { ...text, contentType: "image", content: null, imageUrl: "https://images.example.org/quake.jpg" },
      { ...text, contentType: "video", content: "", videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
      { ...text, contentType: "Mixed", videoUrl: "https://vimeo.com/123456789" },
    ]) {
      assert.equal(createLessonSchema.safeParse(lesson).success, true, lesson.contentType);
    }
  });

  for (const [label, lesson, field] of [
    ["text without text", { ...text, content: "  " }, "content"],
    ["image without an image", { ...text, contentType: "image" }, "imageUrl"],
    ["video without a video", { ...text, contentType: "video" }, "videoUrl"],
    ["mixed without media", { ...text, contentType: "mixed" }, "imageUrl"],
    ["an unsafe video link", { ...text, contentType: "video", videoUrl: "https://evil.example.com/page" }, "videoUrl"],
    ["over-long text", { ...text, content: "x".repeat(20_001) }, "content"],
    ["an unknown content type", { ...text, contentType: "audio" }, "contentType"],
  ]) {
    it(`rejects ${label}`, () => {
      assert.ok(fields(createLessonSchema.safeParse(lesson)).includes(field));
    });
  }

  it("never accepts module or order from the client", () => {
    assert.equal(createLessonSchema.safeParse({ ...text, module: ID }).success, false);
    assert.equal(createLessonSchema.safeParse({ ...text, order: 1 }).success, false);
    assert.equal(updateLessonSchema.safeParse({ order: 2 }).success, false);
    assert.equal(updateLessonSchema.safeParse({}).success, false);
  });

  it("reordering needs a non-empty list of unique IDs", () => {
    assert.equal(reorderLessonsSchema.safeParse({ lessonIds: [ID] }).success, true);
    assert.equal(reorderLessonsSchema.safeParse({ lessonIds: [ID, ID] }).success, false);
    assert.equal(reorderLessonsSchema.safeParse({ lessonIds: [] }).success, false);
    assert.equal(reorderLessonsSchema.safeParse({ lessonIds: ["bad"] }).success, false);
  });
});
