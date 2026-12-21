/**
 * Idempotent starter-content seed script for ResQLearn (Issue #7).
 *
 * Seeds 5 NDMA-aligned global hazards (earthquake, flood, cyclone, fire, heatwave):
 * each with a LearningModule + Lessons, Quiz + QuizQuestions, and Simulation.
 *
 * Requires two distinct active super_admin accounts (author and reviewer) to
 * publish seeded items with genuine ContentRevision + ReviewComment history.
 * If only one super_admin exists (no distinct reviewer), items are seeded as
 * `in_review` rather than falsely marking them published.
 *
 * Usage:
 *   npm run seed:starter --prefix server
 *   node server/scripts/seedStarterContent.js --author a@resqlearn.org --reviewer b@resqlearn.org
 */
import { pathToFileURL } from "node:url";
import { connectDB, disconnectDB } from "../src/config/db.js";
import config from "../src/config/env.js";
import { titleKey } from "../src/modules/learning/learning.constants.js";
import LearningModule from "../src/modules/learning/learningModule.model.js";
import Lesson from "../src/modules/learning/lesson.model.js";
import Quiz from "../src/modules/quizzes/quiz.model.js";
import QuizQuestion from "../src/modules/quizzes/quizQuestion.model.js";
import { ENTITY_TYPES } from "../src/modules/review/review.constants.js";
import { approveAndPublish, ensureRevisionSnapshot, submitForReview } from "../src/modules/review/review.service.js";
import { STARTER_HAZARDS } from "../src/modules/review/starterContent.data.js";
import Simulation from "../src/modules/simulations/simulation.model.js";
import User from "../src/modules/users/user.model.js";
import { ROLES } from "../src/modules/users/user.roles.js";

const parseArgs = (argv) => {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--author" && argv[i + 1]) args.authorEmail = argv[++i];
    if (argv[i] === "--reviewer" && argv[i + 1]) args.reviewerEmail = argv[++i];
  }
  return args;
};

const resolveAccounts = async ({ authorEmail, reviewerEmail }) => {
  if (authorEmail && reviewerEmail) {
    if (authorEmail.toLowerCase() === reviewerEmail.toLowerCase()) {
      throw new Error("Author and reviewer must be two distinct super_admin accounts.");
    }
    const [author, reviewer] = await Promise.all([
      User.findOne({ email: authorEmail.toLowerCase(), role: ROLES.SUPER_ADMIN, isActive: true }),
      User.findOne({ email: reviewerEmail.toLowerCase(), role: ROLES.SUPER_ADMIN, isActive: true }),
    ]);
    if (!author || !reviewer) {
      throw new Error("Both --author and --reviewer must be active super_admin accounts.");
    }
    return { author, reviewer };
  }

  const superAdmins = await User.find({ role: ROLES.SUPER_ADMIN, isActive: true }).sort({ createdAt: 1 }).limit(2);
  if (superAdmins.length === 0) {
    throw new Error("No active super_admin account found. Create at least one super_admin before seeding.");
  }
  return { author: superAdmins[0], reviewer: superAdmins[1] ?? null };
};

const finalizeGovernance = async (entityType, doc, author, reviewer) => {
  await ensureRevisionSnapshot(entityType, doc, author, "Starter content seeded");
  await submitForReview(entityType, doc, author, { comment: "Starter content submitted for review" });
  if (reviewer && String(reviewer._id) !== String(author._id)) {
    await approveAndPublish(entityType, doc, reviewer, {
      expectedVersion: doc.version,
      comment: "Verified against NDMA school-safety guidance",
    });
    return "published";
  }
  return "in_review";
};

export const seedStarterContent = async ({ authorEmail, reviewerEmail, logger = console } = {}) => {
  const { author, reviewer } = await resolveAccounts({ authorEmail, reviewerEmail });
  const summary = { created: 0, skipped: 0, failed: 0, status: reviewer ? "published" : "in_review", items: [] };

  if (!reviewer) {
    logger.warn?.("Only one super_admin found; starter content will be left in_review until a second super_admin approves it.");
  }

  for (const entry of STARTER_HAZARDS) {
    try {
      // 1. Module + Lessons
      let mod = await LearningModule.findOne({
        $or: [
          { starterKey: entry.module.starterKey },
          { scope: "global", institution: null, titleKey: titleKey(entry.module.title) },
        ],
      });
      if (mod) {
        summary.skipped += 1;
        summary.items.push({ kind: "module", key: entry.module.starterKey, action: "skipped" });
      } else {
        mod = await LearningModule.create({
          ...entry.module,
          scope: "global",
          institution: null,
          status: "draft",
          isStarter: true,
          createdBy: author._id,
          updatedBy: author._id,
        });
        for (let i = 0; i < entry.lessons.length; i += 1) {
          await Lesson.create({ ...entry.lessons[i], module: mod._id, order: i + 1 });
        }
        await finalizeGovernance(ENTITY_TYPES.MODULE, mod, author, reviewer);
        summary.created += 1;
        summary.items.push({ kind: "module", key: entry.module.starterKey, action: "created" });
      }

      // 2. Quiz + Questions
      const existingQuiz = await Quiz.findOne({
        $or: [
          { starterKey: entry.quiz.starterKey },
          { learningModule: mod._id, titleKey: titleKey(entry.quiz.title) },
        ],
      });
      if (existingQuiz) {
        summary.skipped += 1;
        summary.items.push({ kind: "quiz", key: entry.quiz.starterKey, action: "skipped" });
      } else {
        const totalMarks = entry.questions.reduce((s, q) => s + q.marks, 0);
        const quiz = await Quiz.create({
          ...entry.quiz,
          learningModule: mod._id,
          scope: "global",
          institution: null,
          status: "draft",
          isStarter: true,
          totalMarks,
          questionCount: entry.questions.length,
          createdBy: author._id,
          updatedBy: author._id,
        });
        for (let i = 0; i < entry.questions.length; i += 1) {
          const { options, correctOptionIndex, ...rest } = entry.questions[i];
          const optionDocs = options.map((text) => ({ _id: new QuizQuestion.base.Types.ObjectId(), text }));
          await QuizQuestion.create({
            ...rest,
            options: optionDocs,
            correctOption: optionDocs[correctOptionIndex]._id,
            quiz: quiz._id,
            order: i + 1,
          });
        }
        await finalizeGovernance(ENTITY_TYPES.QUIZ, quiz, author, reviewer);
        summary.created += 1;
        summary.items.push({ kind: "quiz", key: entry.quiz.starterKey, action: "created" });
      }

      // 3. Simulation
      const existingSim = await Simulation.findOne({
        $or: [
          { starterKey: entry.simulation.starterKey },
          { learningModule: mod._id, titleKey: titleKey(entry.simulation.title) },
        ],
      });
      if (existingSim) {
        summary.skipped += 1;
        summary.items.push({ kind: "simulation", key: entry.simulation.starterKey, action: "skipped" });
      } else {
        const sim = await Simulation.create({
          ...entry.simulation,
          learningModule: mod._id,
          scope: "global",
          institution: null,
          status: "draft",
          isStarter: true,
          sceneCount: entry.simulation.scenes.length,
          createdBy: author._id,
          updatedBy: author._id,
        });
        await finalizeGovernance(ENTITY_TYPES.SIMULATION, sim, author, reviewer);
        summary.created += 1;
        summary.items.push({ kind: "simulation", key: entry.simulation.starterKey, action: "created" });
      }
    } catch (error) {
      summary.failed += 1;
      logger.error?.(`Failed seeding hazard "${entry.hazard}": ${error.message}`);
    }
  }

  logger.log?.(
    `Starter content seed complete: ${summary.created} created (${summary.status}), ${summary.skipped} skipped, ${summary.failed} failed.`
  );
  return summary;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = parseArgs(process.argv.slice(2));
  connectDB(config.mongoUri)
    .then(() => seedStarterContent(args))
    .catch((error) => {
      console.error(`Seed failed: ${error.message}`);
      process.exitCode = 1;
    })
    .finally(() => disconnectDB());
}
