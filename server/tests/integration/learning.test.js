import "../helpers/testEnv.js";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import createApp from "../../src/app.js";
import Institution from "../../src/modules/institutions/institution.model.js";
import LearningModule from "../../src/modules/learning/learningModule.model.js";
import Lesson from "../../src/modules/learning/lesson.model.js";
import LearningProgress from "../../src/modules/progress/progress.model.js";
import User from "../../src/modules/users/user.model.js";
import { ROLES } from "../../src/modules/users/user.roles.js";
import { clearTestDb, startTestDb, stopTestDb } from "../helpers/db.js";
import { createTestInstitution, createTestUser } from "../helpers/fixtures.js";
import { startTestServer } from "../helpers/http.js";

let api;
let n = 0;
let schoolA, schoolB, superAdmin, superAdmin2, adminA, adminB, teacherA, studentA, studentA2, studentB, publicStudent;

const call = (method, path, cookie, body) => api.request(method, path, { cookie, body });
const moduleBody = (overrides = {}) => {
  n += 1;
  return {
    title: `Safety module ${n}`,
    description: "Practical steps to stay safe in an emergency.",
    category: "earthquake",
    difficulty: "beginner",
    estimatedDuration: 20,
    ...overrides,
  };
};
const lessonBody = (overrides = {}) => ({
  title: "Know your exits",
  contentType: "text",
  content: "Find two ways out of every room.",
  estimatedDuration: 5,
  ...overrides,
});

const createModule = async (as, body = moduleBody()) => {
  const res = await call("POST", "/api/modules", as.cookie, body);
  assert.equal(res.status, 201, `create module: ${res.text}`);
  return res.body.module;
};
const addLesson = async (as, moduleId, body = lessonBody()) => {
  const res = await call("POST", `/api/modules/${moduleId}/lessons`, as.cookie, body);
  assert.equal(res.status, 201, `add lesson: ${res.text}`);
  return res.body.lesson;
};
const publish = async (as, moduleId) => {
  const reviewer = as === superAdmin ? superAdmin2 : superAdmin;
  const sub = await call("POST", `/api/modules/${moduleId}/review/submit`, as.cookie, {});
  assert.equal(sub.status, 200, `submit: ${sub.text}`);
  const res = await call("POST", `/api/modules/${moduleId}/review/approve`, reviewer.cookie, {});
  assert.equal(res.status, 200, `approve: ${res.text}`);
};
/** A published module with `lessons` text lessons. */
const publishedModule = async (as, body, lessons = 1) => {
  const module = await createModule(as, body);
  const created = [];
  for (let i = 0; i < lessons; i += 1) created.push(await addLesson(as, module.id, lessonBody({ title: `Lesson ${i + 1}` })));
  await publish(as, module.id);
  return { module, lessons: created };
};
const titles = async (as, query = "") =>
  (await call("GET", `/api/modules?limit=50${query}`, as.cookie)).body.modules.map((m) => m.title).sort();

before(async () => {
  await startTestDb();
  api = await startTestServer(createApp({ rateLimits: { api: 100_000, login: 1_000, register: 1_000 } }));
});
after(async () => {
  await api?.close();
  await stopTestDb();
});
beforeEach(async () => {
  await clearTestDb();
  schoolA = await createTestInstitution({ name: "School A" });
  schoolB = await createTestInstitution({ name: "School B" });
  superAdmin = await createTestUser(ROLES.SUPER_ADMIN);
  superAdmin2 = await createTestUser(ROLES.SUPER_ADMIN);
  adminA = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: schoolA._id });
  adminB = await createTestUser(ROLES.INSTITUTION_ADMIN, { institution: schoolB._id });
  teacherA = await createTestUser(ROLES.TEACHER, { institution: schoolA._id });
  studentA = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
  studentA2 = await createTestUser(ROLES.STUDENT, { institution: schoolA._id });
  studentB = await createTestUser(ROLES.STUDENT, { institution: schoolB._id });
  publicStudent = await createTestUser(ROLES.STUDENT);
});

describe("creating modules", () => {
  it("super admin creates a global module (draft, no institution)", async () => {
    const module = await createModule(superAdmin, moduleBody({ scope: "global", category: "Industrial accident" }));
    assert.equal(module.scope, "global");
    assert.equal(module.institution, null);
    assert.equal(module.status, "draft");
    assert.equal(module.category, "industrial_accident");
    assert.equal(module.canManage, true);
    const stored = await LearningModule.findById(module.id);
    assert.equal(String(stored.createdBy), String(superAdmin.user._id));
  });

  it("super admin creates a module for a chosen institution, which must exist and be active", async () => {
    const module = await createModule(superAdmin, moduleBody({ scope: "institution", institution: String(schoolB._id) }));
    assert.equal(module.institution, String(schoolB._id));

    const unknown = await call("POST", "/api/modules", superAdmin.cookie, moduleBody({ scope: "institution", institution: String(new mongoose.Types.ObjectId()) }));
    assert.equal(unknown.status, 404);
    await Institution.updateOne({ _id: schoolB._id }, { isActive: false });
    const inactive = await call("POST", "/api/modules", superAdmin.cookie, moduleBody({ scope: "institution", institution: String(schoolB._id) }));
    assert.equal(inactive.status, 409);
    const invalid = await call("POST", "/api/modules", superAdmin.cookie, moduleBody({ scope: "global", institution: String(schoolA._id) }));
    assert.equal(invalid.status, 400);
  });

  it("institution admin creates a module that always belongs to their own institution", async () => {
    const module = await createModule(adminA);
    assert.equal(module.scope, "institution");
    assert.equal(module.institution, String(schoolA._id));
  });

  it("institution admin can't create for another institution or globally (403), and nothing is saved", async () => {
    for (const extra of [{ institution: String(schoolB._id) }, { scope: "global" }, { scope: "institution", institution: String(schoolA._id) }]) {
      const res = await call("POST", "/api/modules", adminA.cookie, moduleBody(extra));
      assert.equal(res.status, 403, JSON.stringify(extra));
    }
    assert.equal(await LearningModule.countDocuments(), 0);
  });

  it("teachers, students and visitors can't create modules", async () => {
    assert.equal((await call("POST", "/api/modules", undefined, moduleBody())).status, 401);
    for (const as of [teacherA, studentA]) assert.equal((await call("POST", "/api/modules", as.cookie, moduleBody())).status, 403);
  });

  it("rejects a duplicate title for the same audience only", async () => {
    await createModule(adminA, moduleBody({ title: "Flood Safety" }));
    const dup = await call("POST", "/api/modules", adminA.cookie, moduleBody({ title: "  flood   SAFETY " }));
    assert.equal(dup.status, 409);
    await createModule(adminB, moduleBody({ title: "Flood Safety" }));
    await createModule(superAdmin, moduleBody({ title: "Flood Safety", scope: "global" }));
    assert.equal(await LearningModule.countDocuments(), 3);
  });

  it("validates input (400)", async () => {
    const res = await call("POST", "/api/modules", adminA.cookie, moduleBody({ category: "volcano", estimatedDuration: -1, thumbnailUrl: "javascript:alert(1)" }));
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.details.map((d) => d.field).sort(), ["category", "estimatedDuration", "thumbnailUrl"]);
  });
});

describe("who sees which modules", () => {
  beforeEach(async () => {
    await publishedModule(superAdmin, moduleBody({ title: "Global published", scope: "global" }));
    await createModule(superAdmin, moduleBody({ title: "Global draft", scope: "global" }));
    await publishedModule(adminA, moduleBody({ title: "A published" }));
    await createModule(adminA, moduleBody({ title: "A draft" }));
    await publishedModule(adminB, moduleBody({ title: "B published" }));
  });

  it("students and teachers see published global modules and their own institution's", async () => {
    assert.deepEqual(await titles(studentA), ["A published", "Global published"]);
    assert.deepEqual(await titles(teacherA), ["A published", "Global published"]);
    assert.deepEqual(await titles(studentB), ["B published", "Global published"]);
  });

  it("users without an institution see published global modules only", async () => {
    assert.deepEqual(await titles(publicStudent), ["Global published"]);
  });

  it("institution admins see published global modules and all of their own (including drafts)", async () => {
    assert.deepEqual(await titles(adminA), ["A draft", "A published", "Global published"]);
  });

  it("super admins see everything and can filter by scope, institution and status", async () => {
    assert.equal((await titles(superAdmin)).length, 5);
    assert.deepEqual(await titles(superAdmin, "&scope=global"), ["Global draft", "Global published"]);
    assert.deepEqual(await titles(superAdmin, `&institution=${schoolA._id}`), ["A draft", "A published"]);
    assert.deepEqual(await titles(superAdmin, "&status=draft"), ["A draft", "Global draft"]);
  });

  it("filters can't widen access: a student asking for drafts or another institution gets nothing extra", async () => {
    assert.deepEqual(await titles(studentA, "&status=draft"), []);
    assert.deepEqual(await titles(studentA, `&institution=${schoolB._id}`), []);
  });

  it("opening a hidden module by ID answers 404 (drafts, other institutions)", async () => {
    const ids = Object.fromEntries((await LearningModule.find()).map((m) => [m.title, String(m._id)]));
    for (const title of ["B published", "Global draft", "A draft"]) {
      assert.equal((await call("GET", `/api/modules/${ids[title]}`, studentA.cookie)).status, 404, title);
      assert.equal((await call("GET", `/api/modules/${ids[title]}/lessons`, studentA.cookie)).status, 404, title);
    }
    assert.equal((await call("GET", `/api/modules/${ids["B published"]}`, adminA.cookie)).status, 404);
    assert.equal((await call("GET", `/api/modules/${ids["Global published"]}`, studentA.cookie)).status, 200);
    assert.equal((await call("GET", "/api/modules/not-an-id", studentA.cookie)).status, 400);
  });

  it("searches title and description, filters category and difficulty, and paginates", async () => {
    await publishedModule(superAdmin, moduleBody({ title: "Cyclone shelters", scope: "global", category: "cyclone", difficulty: "advanced" }));
    assert.deepEqual(await titles(studentA, "&search=shelters"), ["Cyclone shelters"]);
    assert.deepEqual(await titles(studentA, "&search=practical"), ["A published", "Cyclone shelters", "Global published"]);
    assert.deepEqual(await titles(studentA, "&category=Cyclone"), ["Cyclone shelters"]);
    assert.deepEqual(await titles(studentA, "&difficulty=advanced"), ["Cyclone shelters"]);
    const page = await call("GET", "/api/modules?limit=2&page=2", studentA.cookie);
    assert.deepEqual(page.body.pagination, { page: 2, limit: 2, total: 3, totalPages: 2 });
    assert.equal(page.body.modules[0].lessonCount, 1);
  });
});

describe("managing modules", () => {
  it("institution admins can't change, publish or delete global modules (403)", async () => {
    const { module } = await publishedModule(superAdmin, moduleBody({ scope: "global" }));
    const base = `/api/modules/${module.id}`;
    assert.equal((await call("PATCH", base, adminA.cookie, { title: "Hijacked" })).status, 403);
    assert.equal((await call("PATCH", `${base}/status`, adminA.cookie, { status: "draft" })).status, 403);
    assert.equal((await call("DELETE", base, adminA.cookie)).status, 403);
    assert.equal((await call("GET", base, adminA.cookie)).body.module.canManage, false);
    assert.equal((await LearningModule.findById(module.id)).status, "published");
  });

  it("institution admins can't even see another institution's modules (404)", async () => {
    const module = await createModule(adminB);
    assert.equal((await call("PATCH", `/api/modules/${module.id}`, adminA.cookie, { title: "Hijacked" })).status, 404);
    assert.equal((await call("DELETE", `/api/modules/${module.id}`, adminA.cookie)).status, 404);
  });

  it("teachers and students can't change modules (403)", async () => {
    const { module, lessons } = await publishedModule(adminA, moduleBody());
    for (const as of [teacherA, studentA]) {
      assert.equal((await call("PATCH", `/api/modules/${module.id}`, as.cookie, { title: "Changed" })).status, 403);
      assert.equal((await call("DELETE", `/api/modules/${module.id}`, as.cookie)).status, 403);
      assert.equal((await call("PATCH", `/api/modules/${module.id}/status`, as.cookie, { status: "draft" })).status, 403);
      assert.equal((await call("POST", `/api/modules/${module.id}/lessons`, as.cookie, lessonBody())).status, 403);
      assert.equal((await call("PATCH", `/api/modules/${module.id}/lessons/${lessons[0].id}`, as.cookie, { title: "Changed" })).status, 403);
      assert.equal((await call("DELETE", `/api/modules/${module.id}/lessons/${lessons[0].id}`, as.cookie)).status, 403);
    }
  });

  it("owners can edit details but not protected fields (403)", async () => {
    const module = await createModule(adminA);
    const ok = await call("PATCH", `/api/modules/${module.id}`, adminA.cookie, { title: "Renamed module", learningObjectives: ["Find exits"] });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.module.title, "Renamed module");
    for (const body of [{ scope: "global" }, { institution: String(schoolB._id) }, { status: "published" }, { createdBy: String(adminA.user._id) }]) {
      assert.equal((await call("PATCH", `/api/modules/${module.id}`, adminA.cookie, body)).status, 403, JSON.stringify(body));
    }
    const stored = await LearningModule.findById(module.id);
    assert.equal(String(stored.institution), String(schoolA._id));
    assert.equal(stored.scope, "institution");
  });

  it("publishing needs a lesson and review; unpublishing hides the module from students again", async () => {
    const module = await createModule(adminA);
    const status = `/api/modules/${module.id}/status`;
    assert.equal((await call("POST", `/api/modules/${module.id}/review/submit`, adminA.cookie, {})).status, 409);
    await addLesson(adminA, module.id);
    assert.equal((await call("PATCH", status, adminA.cookie, { status: "published" })).status, 409);
    assert.equal((await call("POST", `/api/modules/${module.id}/review/submit`, adminA.cookie, {})).body.module.status, "in_review");
    assert.equal((await call("POST", `/api/modules/${module.id}/review/approve`, superAdmin.cookie, {})).body.module.status, "published");
    assert.equal((await call("GET", `/api/modules/${module.id}`, studentA.cookie)).status, 200);
    assert.equal((await call("PATCH", status, adminA.cookie, { status: "draft" })).status, 200);
    assert.equal((await call("GET", `/api/modules/${module.id}`, studentA.cookie)).status, 404);
  });

  it("deleting a module removes its lessons and progress", async () => {
    const { module, lessons } = await publishedModule(adminA, moduleBody());
    await call("POST", `/api/modules/${module.id}/progress/lessons/${lessons[0].id}`, studentA.cookie);
    assert.equal(await LearningProgress.countDocuments(), 1);
    assert.equal((await call("DELETE", `/api/modules/${module.id}`, adminA.cookie)).status, 200);
    assert.equal(await Lesson.countDocuments({ module: module.id }), 0);
    assert.equal(await LearningProgress.countDocuments(), 0);
    assert.equal((await call("GET", `/api/modules/${module.id}`, adminA.cookie)).status, 404);
  });
});

describe("lessons", () => {
  it("are added in order and listed in order; lists omit the lesson body", async () => {
    const module = await createModule(adminA);
    for (const title of ["First", "Second", "Third"]) await addLesson(adminA, module.id, lessonBody({ title }));
    const list = (await call("GET", `/api/modules/${module.id}/lessons`, adminA.cookie)).body.lessons;
    assert.deepEqual(list.map((l) => [l.title, l.order]), [["First", 1], ["Second", 2], ["Third", 3]]);
    assert.equal(list[0].content, undefined);
    const one = await call("GET", `/api/modules/${module.id}/lessons/${list[0].id}`, adminA.cookie);
    assert.equal(one.body.lesson.content, "Find two ways out of every room.");
  });

  it("ignore client-sent module or order (400)", async () => {
    const module = await createModule(adminA);
    const other = await createModule(adminA);
    assert.equal((await call("POST", `/api/modules/${module.id}/lessons`, adminA.cookie, lessonBody({ module: other.id }))).status, 400);
    assert.equal((await call("POST", `/api/modules/${module.id}/lessons`, adminA.cookie, lessonBody({ order: 9 }))).status, 400);
  });

  it("re-check content rules on update", async () => {
    const module = await createModule(adminA);
    const lesson = await addLesson(adminA, module.id);
    const path = `/api/modules/${module.id}/lessons/${lesson.id}`;
    const bad = await call("PATCH", path, adminA.cookie, { contentType: "video" });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.details[0].field, "videoUrl");
    const good = await call("PATCH", path, adminA.cookie, { contentType: "video", videoUrl: "https://youtu.be/dQw4w9WgXcQ" });
    assert.equal(good.status, 200);
    assert.equal(good.body.lesson.videoUrl, "https://youtu.be/dQw4w9WgXcQ");
  });

  it("reorder with a complete list only", async () => {
    const module = await createModule(adminA);
    const [l1, l2, l3] = [await addLesson(adminA, module.id), await addLesson(adminA, module.id), await addLesson(adminA, module.id)];
    const path = `/api/modules/${module.id}/lessons/order`;
    const res = await call("PUT", path, adminA.cookie, { lessonIds: [l3.id, l1.id, l2.id] });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.lessons.map((l) => l.id), [l3.id, l1.id, l2.id]);
    assert.deepEqual(res.body.lessons.map((l) => l.order), [1, 2, 3]);

    assert.equal((await call("PUT", path, adminA.cookie, { lessonIds: [l1.id, l2.id] })).status, 400);
    const foreign = await addLesson(adminA, (await createModule(adminA)).id);
    assert.equal((await call("PUT", path, adminA.cookie, { lessonIds: [l1.id, l2.id, foreign.id] })).status, 400);
  });

  it("deleting closes the gap, but a published module keeps at least one lesson", async () => {
    const module = await createModule(adminA);
    const [l1, l2, l3] = [await addLesson(adminA, module.id), await addLesson(adminA, module.id), await addLesson(adminA, module.id)];
    assert.equal((await call("DELETE", `/api/modules/${module.id}/lessons/${l2.id}`, adminA.cookie)).status, 200);
    const orders = (await Lesson.find({ module: module.id }).sort({ order: 1 })).map((l) => [String(l._id), l.order]);
    assert.deepEqual(orders, [[l1.id, 1], [l3.id, 2]]);

    await call("DELETE", `/api/modules/${module.id}/lessons/${l3.id}`, adminA.cookie);
    await publish(adminA, module.id);
    assert.equal((await call("DELETE", `/api/modules/${module.id}/lessons/${l1.id}`, adminA.cookie)).status, 409);
  });

  it("institution admins can't touch lessons of global or other institutions' modules", async () => {
    const { module: global, lessons: [globalLesson] } = await publishedModule(superAdmin, moduleBody({ scope: "global" }));
    const { module: modB, lessons: [lessonB] } = await publishedModule(adminB, moduleBody());
    assert.equal((await call("POST", `/api/modules/${global.id}/lessons`, adminA.cookie, lessonBody())).status, 403);
    assert.equal((await call("PATCH", `/api/modules/${global.id}/lessons/${globalLesson.id}`, adminA.cookie, { title: "Changed" })).status, 403);
    assert.equal((await call("PUT", `/api/modules/${global.id}/lessons/order`, adminA.cookie, { lessonIds: [globalLesson.id] })).status, 403);
    assert.equal((await call("DELETE", `/api/modules/${modB.id}/lessons/${lessonB.id}`, adminA.cookie)).status, 404);
    assert.equal(await Lesson.countDocuments(), 2);
  });

  it("students can open lessons of visible published modules only", async () => {
    const { module, lessons: [lesson] } = await publishedModule(adminA, moduleBody());
    const draft = await createModule(adminA);
    const draftLesson = await addLesson(adminA, draft.id);
    assert.equal((await call("GET", `/api/modules/${module.id}/lessons/${lesson.id}`, studentA.cookie)).status, 200);
    assert.equal((await call("GET", `/api/modules/${draft.id}/lessons/${draftLesson.id}`, studentA.cookie)).status, 404);
    assert.equal((await call("GET", `/api/modules/${module.id}/lessons/${draftLesson.id}`, studentA.cookie)).status, 404, "lesson from another module");
    assert.equal((await call("GET", `/api/modules/${module.id}/lessons/${lesson.id}`, studentB.cookie)).status, 404);
  });
});

describe("learning progress", () => {
  it("a student completes lessons; progress is recalculated and never double-counted", async () => {
    const { module, lessons } = await publishedModule(adminA, moduleBody(), 3);
    const complete = (lesson) => call("POST", `/api/modules/${module.id}/progress/lessons/${lesson.id}`, studentA.cookie);

    assert.equal((await complete(lessons[0])).body.progress.completionPercentage, 33);
    assert.equal((await complete(lessons[0])).body.progress.completedCount, 1, "same lesson twice counts once");
    await complete(lessons[1]);
    const done = (await complete(lessons[2])).body.progress;
    assert.equal(done.completionPercentage, 100);
    assert.ok(done.completedAt);
    assert.equal(done.lastAccessedLesson, lessons[2].id);

    const undone = await call("DELETE", `/api/modules/${module.id}/progress/lessons/${lessons[2].id}`, studentA.cookie);
    assert.equal(undone.body.progress.completionPercentage, 66);
    assert.equal(undone.body.progress.completedAt, null);
    assert.equal(await LearningProgress.countDocuments({ user: studentA.user._id }), 1, "one record per user and module");
  });

  it("each user only ever reads and changes their own progress", async () => {
    const { module, lessons } = await publishedModule(adminA, moduleBody(), 2);
    await call("POST", `/api/modules/${module.id}/progress/lessons/${lessons[0].id}`, studentA2.cookie);

    // There is no user ID in any progress route; sending one in a body is rejected.
    const spoof = await call("PUT", `/api/modules/${module.id}/progress/last-lesson`, studentA.cookie, { lessonId: lessons[1].id, user: String(studentA2.user._id) });
    assert.equal(spoof.status, 400);

    await call("POST", `/api/modules/${module.id}/progress/lessons/${lessons[1].id}`, studentA.cookie);
    const mine = (await call("GET", `/api/modules/${module.id}/progress`, studentA.cookie)).body.progress;
    const theirs = (await call("GET", `/api/modules/${module.id}/progress`, studentA2.cookie)).body.progress;
    assert.deepEqual(mine.completedLessons, [lessons[1].id]);
    assert.deepEqual(theirs.completedLessons, [lessons[0].id]);
  });

  it("can't be recorded for inaccessible, draft or deleted modules, or foreign lessons (404)", async () => {
    const { module: modB, lessons: [lessonB] } = await publishedModule(adminB, moduleBody());
    const draft = await createModule(adminA);
    const draftLesson = await addLesson(adminA, draft.id);
    const { module, lessons: [lesson] } = await publishedModule(adminA, moduleBody());

    assert.equal((await call("POST", `/api/modules/${modB.id}/progress/lessons/${lessonB.id}`, studentA.cookie)).status, 404);
    assert.equal((await call("POST", `/api/modules/${draft.id}/progress/lessons/${draftLesson.id}`, studentA.cookie)).status, 404);
    assert.equal((await call("POST", `/api/modules/${module.id}/progress/lessons/${lessonB.id}`, studentA.cookie)).status, 404, "lesson of another module");

    await call("DELETE", `/api/modules/${module.id}`, adminA.cookie);
    assert.equal((await call("POST", `/api/modules/${module.id}/progress/lessons/${lesson.id}`, studentA.cookie)).status, 404);
    assert.equal(await LearningProgress.countDocuments(), 0);
  });

  it("is for students and teachers only (403 for admins)", async () => {
    const { module, lessons: [lesson] } = await publishedModule(adminA, moduleBody());
    assert.equal((await call("POST", `/api/modules/${module.id}/progress/lessons/${lesson.id}`, teacherA.cookie)).status, 200);
    assert.equal((await call("POST", `/api/modules/${module.id}/progress/lessons/${lesson.id}`, adminA.cookie)).status, 403);
    assert.equal((await call("GET", "/api/progress", superAdmin.cookie)).status, 403);
  });

  it("is recalculated when lessons are added or removed", async () => {
    const { module, lessons: [lesson] } = await publishedModule(adminA, moduleBody());
    await call("POST", `/api/modules/${module.id}/progress/lessons/${lesson.id}`, studentA.cookie);
    const stored = () => LearningProgress.findOne({ user: studentA.user._id, module: module.id });
    assert.equal((await stored()).completionPercentage, 100);

    const extra = await addLesson(adminA, module.id);
    assert.equal((await stored()).completionPercentage, 50);
    assert.equal((await stored()).completedAt, null);

    await call("DELETE", `/api/modules/${module.id}/lessons/${extra.id}`, adminA.cookie);
    assert.equal((await stored()).completionPercentage, 100);
  });

  it("remembers the last lesson and lists progress only for modules still visible", async () => {
    const { module, lessons } = await publishedModule(adminA, moduleBody(), 2);
    const last = await call("PUT", `/api/modules/${module.id}/progress/last-lesson`, studentA.cookie, { lessonId: lessons[1].id });
    assert.equal(last.body.progress.lastAccessedLesson, lessons[1].id);
    assert.equal(last.body.progress.completionPercentage, 0);

    assert.deepEqual((await call("GET", "/api/progress", studentA.cookie)).body.progress.map((p) => p.module), [module.id]);
    await call("PATCH", `/api/modules/${module.id}/status`, adminA.cookie, { status: "draft" });
    assert.deepEqual((await call("GET", "/api/progress", studentA.cookie)).body.progress, []);
  });
});

describe("existing access restrictions still apply", () => {
  it("users of a deactivated institution are refused (403); public students keep global modules", async () => {
    await publishedModule(superAdmin, moduleBody({ title: "Global", scope: "global" }));
    await Institution.updateOne({ _id: schoolA._id }, { isActive: false });
    assert.equal((await call("GET", "/api/modules", studentA.cookie)).status, 403);
    assert.equal((await call("POST", "/api/modules", adminA.cookie, moduleBody())).status, 403);
    assert.deepEqual(await titles(publicStudent), ["Global"]);
    assert.deepEqual(await titles(studentB), ["Global"]);
  });

  it("deactivated accounts lose access immediately (401)", async () => {
    await User.updateOne({ _id: studentA.user._id }, { isActive: false });
    assert.equal((await call("GET", "/api/modules", studentA.cookie)).status, 401);
  });
});
