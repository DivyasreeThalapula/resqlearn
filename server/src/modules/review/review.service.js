import ApiError from "../../utils/ApiError.js";
import { canManageModule, moduleVisibilityFilter } from "../learning/learning.access.js";
import LearningModule from "../learning/learningModule.model.js";
import Lesson from "../learning/lesson.model.js";
import Quiz from "../quizzes/quiz.model.js";
import QuizQuestion from "../quizzes/quizQuestion.model.js";
import { scenarioProblems } from "../simulations/simulation.graph.js";
import Simulation from "../simulations/simulation.model.js";
import User from "../users/user.model.js";
import ContentRevision from "./contentRevision.model.js";
import { ENTITY_TYPES, REVIEW_ACTIONS, REVIEW_DECISIONS } from "./review.constants.js";
import ReviewComment from "./reviewComment.model.js";

export const PROTECTED_GOVERNANCE_FIELDS = Object.freeze(["review", "version", "isStarter", "starterKey"]);

/** True if `user` can approve `doc` right now (manager, in_review, and not the author/submitter). */
export const canApproveReview = (user, doc) => {
  if (!user || !doc || doc.status !== "in_review") return false;
  if (!canManageModule(user, doc)) return false;
  const submittedBy = doc.review?.submittedBy ? String(doc.review.submittedBy) : null;
  if (!submittedBy || submittedBy === String(user._id)) return false;
  if (doc.updatedBy && String(doc.updatedBy) === String(user._id)) return false;
  return true;
};

/** Serializes governance metadata on public module/quiz/simulation responses. */
export const serializeGovernance = (doc, user) => ({
  version: doc.version ?? 1,
  isStarter: Boolean(doc.isStarter),
  sourceReferences: (doc.sourceReferences ?? []).map((r) => ({
    title: r.title,
    organization: r.organization,
    url: r.url ?? null,
    section: r.section ?? null,
    year: r.year ?? null,
    notes: r.notes ?? null,
  })),
  review: {
    submittedBy: doc.review?.submittedBy ? String(doc.review.submittedBy) : null,
    submittedAt: doc.review?.submittedAt ?? null,
    submittedVersion: doc.review?.submittedVersion ?? null,
    reviewedBy: doc.review?.reviewedBy ? String(doc.review.reviewedBy) : null,
    reviewedAt: doc.review?.reviewedAt ?? null,
    decision: doc.review?.decision ?? null,
  },
  canApprove: canApproveReview(user, doc),
});

export const buildSnapshot = async (entityType, doc) => {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : doc;
  if (entityType === ENTITY_TYPES.MODULE) {
    const lessons = await Lesson.find({ module: plain._id }).sort({ order: 1 }).lean();
    return {
      title: plain.title,
      description: plain.description,
      category: plain.category,
      difficulty: plain.difficulty,
      estimatedDuration: plain.estimatedDuration,
      thumbnailUrl: plain.thumbnailUrl ?? null,
      learningObjectives: plain.learningObjectives ?? [],
      scope: plain.scope,
      institution: plain.institution ? String(plain.institution) : null,
      sourceReferences: plain.sourceReferences ?? [],
      lessons: lessons.map((l) => ({
        id: String(l._id),
        title: l.title,
        description: l.description ?? null,
        contentType: l.contentType,
        content: l.content ?? null,
        imageUrl: l.imageUrl ?? null,
        videoUrl: l.videoUrl ?? null,
        order: l.order,
        estimatedDuration: l.estimatedDuration,
      })),
    };
  }
  if (entityType === ENTITY_TYPES.QUIZ) {
    const questions = await QuizQuestion.find({ quiz: plain._id }).sort({ order: 1 }).lean();
    return {
      title: plain.title,
      description: plain.description ?? null,
      learningModule: String(plain.learningModule),
      scope: plain.scope,
      institution: plain.institution ? String(plain.institution) : null,
      timeLimitMinutes: plain.timeLimitMinutes ?? null,
      passingScore: plain.passingScore,
      maxAttempts: plain.maxAttempts,
      totalMarks: plain.totalMarks,
      questionCount: plain.questionCount,
      sourceReferences: plain.sourceReferences ?? [],
      questions: questions.map((q) => ({
        id: String(q._id),
        text: q.text,
        options: (q.options ?? []).map((o) => ({ id: String(o._id), text: o.text })),
        correctOption: String(q.correctOption),
        explanation: q.explanation,
        marks: q.marks,
        order: q.order,
      })),
    };
  }
  return {
    title: plain.title,
    description: plain.description ?? null,
    learningModule: String(plain.learningModule),
    scope: plain.scope,
    institution: plain.institution ? String(plain.institution) : null,
    maxRuns: plain.maxRuns,
    startScene: plain.startScene ?? null,
    scenes: plain.scenes ?? [],
    sceneCount: plain.sceneCount ?? 0,
    sourceReferences: plain.sourceReferences ?? [],
  };
};

export const ensureRevisionSnapshot = async (entityType, doc, user, changeSummary = "") => {
  const version = doc.version ?? 1;
  const snapshot = await buildSnapshot(entityType, doc);
  await ContentRevision.findOneAndUpdate(
    { entityType, entityId: doc._id, version },
    { $setOnInsert: { snapshot, changeSummary, createdBy: user._id } },
    { upsert: true, returnDocument: "after" }
  );
};

/** Throws 409 if content is currently in review (locked against edits). */
export const assertNotInReview = (doc, label = "content") => {
  if (doc.status === "in_review") {
    throw ApiError.conflict(`This ${label} is currently in review. Request changes or move it back to draft before editing.`);
  }
};

/**
 * Records a content change: increments `version`, demotes `published` content
 * back to `draft` (requiring re-review), saves `doc`, and writes a new snapshot.
 */
export const applyContentEdit = async (entityType, doc, user, changeSummary = "Content updated") => {
  const wasPublished = doc.status === "published";
  doc.version = (doc.version ?? 1) + 1;
  doc.updatedBy = user._id;
  if (wasPublished) {
    doc.status = "draft";
    doc.publishedAt = null;
    if (doc.review) doc.review.decision = null;
  }
  await doc.save();
  await ensureRevisionSnapshot(entityType, doc, user, changeSummary);
  if (wasPublished) {
    await ReviewComment.create({
      entityType,
      entityId: doc._id,
      version: doc.version,
      author: user._id,
      authorRole: user.role,
      action: REVIEW_ACTIONS.UNPUBLISHED,
      body: "Published content was edited and returned to draft for re-review.",
    });
  }
  return doc;
};

export const assertReadyForPublish = async (entityType, doc) => {
  if (entityType === ENTITY_TYPES.MODULE) {
    if (!(await Lesson.exists({ module: doc._id }))) {
      throw ApiError.conflict("Add at least one lesson before submitting this module for review");
    }
  } else if (entityType === ENTITY_TYPES.QUIZ) {
    if (!(await QuizQuestion.exists({ quiz: doc._id }))) {
      throw ApiError.conflict("Add at least one question before submitting this quiz for review");
    }
  } else if (entityType === ENTITY_TYPES.SIMULATION) {
    const problems = scenarioProblems(doc.toObject());
    if (problems.length > 0) {
      throw ApiError.conflict("This simulation can't be submitted for review yet. Fix the problems listed.", problems);
    }
  }
};

export const submitForReview = async (entityType, doc, user, { comment = "" } = {}) => {
  if (doc.status !== "draft") {
    throw ApiError.conflict("Only draft content can be submitted for review");
  }
  await assertReadyForPublish(entityType, doc);

  doc.version = doc.version ?? 1;
  await ensureRevisionSnapshot(entityType, doc, user, "Submitted for review");

  const now = new Date();
  doc.status = "in_review";
  doc.updatedBy = user._id;
  doc.review = {
    submittedBy: user._id,
    submittedAt: now,
    submittedVersion: doc.version,
    reviewedBy: null,
    reviewedAt: null,
    decision: null,
  };
  await doc.save();

  await ReviewComment.create({
    entityType,
    entityId: doc._id,
    version: doc.version,
    author: user._id,
    authorRole: user.role,
    action: REVIEW_ACTIONS.SUBMITTED,
    body: comment,
  });

  return doc;
};

export const approveAndPublish = async (entityType, doc, user, { expectedVersion, comment = "" } = {}) => {
  if (doc.status !== "in_review") {
    throw ApiError.conflict("Only content in review can be approved");
  }
  const submittedBy = doc.review?.submittedBy ? String(doc.review.submittedBy) : null;
  if (!submittedBy || submittedBy === String(user._id) || String(doc.updatedBy) === String(user._id)) {
    throw ApiError.forbidden("Authors and submitters cannot approve their own content. Another administrator must review it.");
  }
  if ((expectedVersion !== undefined && expectedVersion !== doc.version) || doc.review.submittedVersion !== doc.version) {
    throw ApiError.conflict("This content has changed since it was submitted for review. Reload and review the latest version.");
  }

  await assertReadyForPublish(entityType, doc);
  await ensureRevisionSnapshot(entityType, doc, user, "Approved and published");

  const now = new Date();
  doc.status = "published";
  doc.publishedAt = now;
  doc.review = {
    ...doc.review.toObject(),
    reviewedBy: user._id,
    reviewedAt: now,
    decision: REVIEW_DECISIONS.APPROVED,
  };
  await doc.save();

  await ReviewComment.create({
    entityType,
    entityId: doc._id,
    version: doc.version,
    author: user._id,
    authorRole: user.role,
    action: REVIEW_ACTIONS.APPROVED,
    body: comment,
  });

  return doc;
};

export const requestChanges = async (entityType, doc, user, { comment, expectedVersion }) => {
  if (doc.status !== "in_review") {
    throw ApiError.conflict("Only content in review can have changes requested");
  }
  if ((expectedVersion !== undefined && expectedVersion !== doc.version) || doc.review?.submittedVersion !== doc.version) {
    throw ApiError.conflict("This content has changed since it was submitted for review. Reload and review the latest version.");
  }

  const now = new Date();
  doc.status = "draft";
  doc.publishedAt = null;
  doc.review = {
    ...doc.review.toObject(),
    reviewedBy: user._id,
    reviewedAt: now,
    decision: REVIEW_DECISIONS.CHANGES_REQUESTED,
  };
  await doc.save();

  await ReviewComment.create({
    entityType,
    entityId: doc._id,
    version: doc.version,
    author: user._id,
    authorRole: user.role,
    action: REVIEW_ACTIONS.CHANGES_REQUESTED,
    body: comment,
  });

  return doc;
};

export const unpublishToDraft = async (entityType, doc, user, { comment = "" } = {}) => {
  if (doc.status === "draft") return doc;
  doc.status = "draft";
  doc.publishedAt = null;
  doc.updatedBy = user._id;
  await doc.save();

  await ReviewComment.create({
    entityType,
    entityId: doc._id,
    version: doc.version ?? 1,
    author: user._id,
    authorRole: user.role,
    action: REVIEW_ACTIONS.UNPUBLISHED,
    body: comment || "Moved back to draft.",
  });

  return doc;
};

export const addReviewComment = async (entityType, doc, user, { body }) => {
  const created = await ReviewComment.create({
    entityType,
    entityId: doc._id,
    version: doc.version ?? 1,
    author: user._id,
    authorRole: user.role,
    action: REVIEW_ACTIONS.COMMENT,
    body,
  });
  return ReviewComment.findById(created._id).populate("author", "name email role").lean();
};

export const getReviewHistory = async (entityType, doc, user) => {
  const [comments, revisions] = await Promise.all([
    ReviewComment.find({ entityType, entityId: doc._id })
      .sort({ createdAt: -1 })
      .populate("author", "name email role")
      .lean(),
    ContentRevision.find({ entityType, entityId: doc._id })
      .sort({ version: -1 })
      .populate("createdBy", "name email role")
      .lean(),
  ]);

  const userIds = [doc.review?.submittedBy, doc.review?.reviewedBy].filter(Boolean);
  const users = userIds.length ? await User.find({ _id: { $in: userIds } }).select("name email role").lean() : [];
  const userMap = Object.fromEntries(users.map((u) => [String(u._id), { id: String(u._id), name: u.name, email: u.email, role: u.role }]));

  return {
    status: doc.status,
    ...serializeGovernance(doc, user),
    submittedByUser: doc.review?.submittedBy ? userMap[String(doc.review.submittedBy)] ?? null : null,
    reviewedByUser: doc.review?.reviewedBy ? userMap[String(doc.review.reviewedBy)] ?? null : null,
    comments: comments.map((c) => ({
      id: String(c._id),
      version: c.version,
      action: c.action,
      body: c.body,
      author: c.author
        ? { id: String(c.author._id), name: c.author.name, email: c.author.email, role: c.author.role }
        : null,
      authorRole: c.authorRole,
      createdAt: c.createdAt,
    })),
    revisions: revisions.map((r) => ({
      id: String(r._id),
      version: r.version,
      changeSummary: r.changeSummary,
      snapshot: r.snapshot,
      createdBy: r.createdBy
        ? { id: String(r.createdBy._id), name: r.createdBy.name, email: r.createdBy.email, role: r.createdBy.role }
        : null,
      createdAt: r.createdAt,
    })),
  };
};

export const listReviewQueue = async (user) => {
  const filter = (Model) => Model.find({ $and: [{ status: "in_review" }, moduleVisibilityFilter(user)] }).lean();
  const [modules, quizzes, simulations] = await Promise.all([
    filter(LearningModule),
    filter(Quiz),
    filter(Simulation),
  ]);

  const toItem = (entityType, doc) => ({
    entityType,
    id: String(doc._id),
    title: doc.title,
    scope: doc.scope,
    institution: doc.institution ? String(doc.institution) : null,
    version: doc.version ?? 1,
    submittedBy: doc.review?.submittedBy ? String(doc.review.submittedBy) : null,
    submittedAt: doc.review?.submittedAt ?? doc.updatedAt,
    canApprove: canApproveReview(user, doc),
  });

  const all = [
    ...modules.filter((m) => canManageModule(user, m)).map((m) => toItem(ENTITY_TYPES.MODULE, m)),
    ...quizzes.filter((q) => canManageModule(user, q)).map((q) => toItem(ENTITY_TYPES.QUIZ, q)),
    ...simulations.filter((s) => canManageModule(user, s)).map((s) => toItem(ENTITY_TYPES.SIMULATION, s)),
  ];

  const submitterIds = [...new Set(all.map((i) => i.submittedBy).filter(Boolean))];
  const submitters = submitterIds.length
    ? await User.find({ _id: { $in: submitterIds } }).select("name email role").lean()
    : [];
  const byId = Object.fromEntries(
    submitters.map((u) => [String(u._id), { id: String(u._id), name: u.name, email: u.email, role: u.role }])
  );

  return all
    .map((item) => ({
      ...item,
      author: item.submittedBy ? byId[item.submittedBy] ?? null : null,
    }))
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
};
