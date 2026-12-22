import "../helpers/testEnv.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_LANGUAGE, LANGUAGE_CODES, languageFilter } from "../../src/config/languages.js";
import { preferencesSchema } from "../../src/modules/auth/auth.schemas.js";
import { createModuleSchema, listModulesQuerySchema } from "../../src/modules/learning/learning.schemas.js";
import { listQuizzesQuerySchema } from "../../src/modules/quizzes/quiz.schemas.js";
import User from "../../src/modules/users/user.model.js";

const clientLanguages = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../client/src/i18n/languages.js");

describe("languages", () => {
  it("only English until pilot schools decide (D9), and the web app offers the same list", () => {
    assert.deepEqual(LANGUAGE_CODES, ["en"]);
    assert.equal(DEFAULT_LANGUAGE, "en");
    const clientCodes = [...fs.readFileSync(clientLanguages, "utf8").matchAll(/code: '([a-z-]+)'/g)].map((m) => m[1]);
    assert.deepEqual(clientCodes, [...LANGUAGE_CODES]);
  });

  it("content from before languages existed counts as English", () => {
    assert.deepEqual(languageFilter("en"), { $or: [{ language: "en" }, { language: { $exists: false } }, { language: null }] });
    assert.deepEqual(languageFilter("hi"), { language: "hi" });
  });

  it("catalogue filters and content accept only available languages", () => {
    assert.equal(listModulesQuerySchema.parse({ language: "en" }).language, "en");
    assert.equal(listModulesQuerySchema.safeParse({ language: "hi" }).success, false);
    assert.equal(listQuizzesQuerySchema.safeParse({ language: "xx" }).success, false);
    const base = { title: "Flood safety", description: "Stay safe when water rises quickly.", category: "flood", difficulty: "beginner", estimatedDuration: 10 };
    const parsed = createModuleSchema.safeParse({ ...base, language: "en" });
    if (parsed.success) assert.equal(parsed.data.language, "en");
    assert.equal(createModuleSchema.safeParse({ ...base, language: "zz" }).success, false);
  });

  it("preferences: language and data saver, nothing else", () => {
    assert.equal(preferencesSchema.safeParse({ language: "en" }).success, true);
    assert.equal(preferencesSchema.safeParse({ dataSaver: true }).success, true);
    assert.equal(preferencesSchema.safeParse({}).success, false);
    assert.equal(preferencesSchema.safeParse({ language: "fr" }).success, false);
    assert.equal(preferencesSchema.safeParse({ role: "super_admin" }).success, false);
  });

  it("new accounts default to English with data saver off", () => {
    const user = new User({ name: "Asha", email: "a@example.com", password: "x" });
    assert.deepEqual({ ...user.preferences.toObject() }, { language: "en", dataSaver: false });
  });
});
