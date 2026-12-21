import ApiError from "../../utils/ApiError.js";
import { institutionFilter } from "../../utils/institutionScope.js";
import Class from "../classes/class.model.js";
import LearningModule from "../learning/learningModule.model.js";
import { MODULE_STATUSES } from "../learning/learning.constants.js";
import LearningProgress from "../progress/progress.model.js";
import Quiz from "../quizzes/quiz.model.js";
import { ATTEMPT_STATUSES, QUIZ_STATUSES } from "../quizzes/quiz.constants.js";
import QuizAttempt from "../quizzes/quizAttempt.model.js";
import { ROLES } from "../users/user.roles.js";
import Certificate, { generateVerificationCode } from "./certificate.model.js";

/**
 * Idempotently issues a certificate for (userId, moduleId) ONLY if:
 * 1. LearningProgress has completedAt != null, AND
 * 2. A published Quiz exists for that module, AND
 * 3. A SUBMITTED + passed QuizAttempt exists for that user & quiz.
 */
export const issueCertificateIfEligible = async (userId, moduleId, institutionId = null) => {
  const existing = await Certificate.findOne({ user: userId, module: moduleId }).lean();
  if (existing) return existing;

  const [progress, quiz] = await Promise.all([
    LearningProgress.findOne({ user: userId, module: moduleId, completedAt: { $ne: null } })
      .select("_id")
      .lean(),
    Quiz.findOne({ learningModule: moduleId, status: QUIZ_STATUSES.PUBLISHED })
      .select("_id")
      .lean(),
  ]);
  if (!progress || !quiz) return null;

  const passingAttempt = await QuizAttempt.findOne({
    user: userId,
    quiz: quiz._id,
    status: ATTEMPT_STATUSES.SUBMITTED,
    passed: true,
  })
    .sort({ submittedAt: -1 })
    .select("_id")
    .lean();
  if (!passingAttempt) return null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await Certificate.create({
        verificationCode: generateVerificationCode(),
        user: userId,
        institution: institutionId ?? null,
        module: moduleId,
        quiz: quiz._id,
        quizAttempt: passingAttempt._id,
        issuedAt: new Date(),
      });
    } catch (err) {
      if (err?.code === 11000) {
        const raced = await Certificate.findOne({ user: userId, module: moduleId }).lean();
        if (raced) return raced;
        continue;
      }
      throw err;
    }
  }
  return null;
};

export const listMyCertificatesAndBadges = async (user) => {
  const [certs, completedProgress] = await Promise.all([
    Certificate.find({ user: user._id, status: "active" })
      .populate("module", "title category")
      .populate("institution", "name")
      .sort({ issuedAt: -1 })
      .lean(),
    LearningProgress.find({ user: user._id, completedAt: { $ne: null } })
      .populate("module", "category status")
      .lean(),
  ]);

  const hazardCounts = new Map();
  for (const p of completedProgress) {
    const cat = p.module?.category;
    if (!cat) continue;
    hazardCounts.set(cat, (hazardCounts.get(cat) ?? 0) + 1);
  }

  const badges = Array.from(hazardCounts.entries()).map(([hazard, completedModules]) => ({
    hazard,
    completedModules,
    earned: completedModules > 0,
  }));

  return {
    certificates: certs.map((c) => ({
      id: String(c._id),
      verificationCode: c.verificationCode,
      issuedAt: c.issuedAt,
      moduleTitle: c.module?.title ?? "Module",
      hazardCategory: c.module?.category ?? null,
      institutionName: c.institution?.name ?? null,
    })),
    badges,
  };
};

export const verifyCertificateByCode = async (code) => {
  const normalized = String(code ?? "").trim().toUpperCase();
  const cert = await Certificate.findOne({ verificationCode: normalized })
    .populate("module", "title category")
    .populate("institution", "name")
    .lean();

  if (!cert) throw ApiError.notFound("Certificate not found");

  // Minimum necessary public information only (no email, userId, or scores).
  return {
    valid: cert.status === "active",
    status: cert.status,
    verificationCode: cert.verificationCode,
    issuedAt: cert.issuedAt,
    moduleTitle: cert.module?.title ?? "Module",
    hazardCategory: cert.module?.category ?? null,
    institutionName: cert.institution?.name ?? null,
  };
};

export const listStaffCertificates = async (user) => {
  if (user.role === ROLES.TEACHER) {
    const scope = institutionFilter(user);
    const classes = await Class.find({ ...scope, teachers: user._id }).select("students").lean();
    const studentIds = [...new Set(classes.flatMap((c) => (c.students ?? []).map(String)))];
    if (!studentIds.length) return [];
    return Certificate.find({ user: { $in: studentIds }, status: "active" })
      .populate("user", "name")
      .populate("module", "title category")
      .sort({ issuedAt: -1 })
      .lean();
  }

  const scope = institutionFilter(user);
  return Certificate.find({ ...scope, status: "active" })
    .populate("user", "name")
    .populate("module", "title category")
    .sort({ issuedAt: -1 })
    .lean();
};
