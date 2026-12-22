import crypto from "node:crypto";
import ApiError from "../../utils/ApiError.js";
import LearningProgress from "../progress/progress.model.js";
import QuizAttempt from "../quizzes/quizAttempt.model.js";
import User from "../users/user.model.js";

const pseudonymousId = (userId, ethicsApprovalRef, salt) =>
  crypto
    .createHmac("sha256", salt)
    .update(`${ethicsApprovalRef}:${String(userId)}`)
    .digest("hex")
    .slice(0, 16);

export const setResearchConsent = async (userId, { consented, ethicsApprovalRef = "" }) => {
  const now = new Date();
  const update = consented
    ? {
        $set: {
          "researchConsent.consented": true,
          "researchConsent.consentedAt": now,
          "researchConsent.withdrawnAt": null,
          "researchConsent.ethicsApprovalRef": ethicsApprovalRef,
        },
      }
    : {
        $set: {
          "researchConsent.consented": false,
          "researchConsent.withdrawnAt": now,
        },
      };

  const user = await User.findByIdAndUpdate(userId, update, { new: true }).select("researchConsent").lean();
  if (!user) throw ApiError.notFound("User not found");
  return user.researchConsent;
};

/**
 * Exports pre/post quiz and module progress ONLY for learners who currently
 * have active research consent. Never includes names, emails, or raw user IDs.
 */
export const exportResearchDataset = async ({ institutionId, preQuizId, postQuizId, ethicsApprovalRef }) => {
  if (!ethicsApprovalRef || !String(ethicsApprovalRef).trim()) {
    throw ApiError.badRequest("Ethics approval reference is required for research exports");
  }

  const salt = process.env.RESEARCH_EXPORT_SALT;
  if (!salt) {
    throw ApiError.internal("RESEARCH_EXPORT_SALT is not configured");
  }

  const userFilter = {
    "researchConsent.consented": true,
    "researchConsent.withdrawnAt": null,
    ...(institutionId ? { institution: institutionId } : {}),
  };

  const consentedUsers = await User.find(userFilter).select("_id").lean();
  const userIds = consentedUsers.map((u) => u._id);
  if (userIds.length === 0) {
    return {
      ethicsApprovalRef: ethicsApprovalRef.trim(),
      exportedAt: new Date().toISOString(),
      participantCount: 0,
      records: [],
    };
  }

  const quizIds = [preQuizId, postQuizId].filter(Boolean);
  const [attempts, progressRows] = await Promise.all([
    QuizAttempt.find({
      user: { $in: userIds },
      status: { $in: ["submitted", "expired"] },
      ...(quizIds.length ? { quiz: { $in: quizIds } } : {}),
    })
      .select("user quiz percentage passed submittedAt")
      .lean(),
    LearningProgress.find({ user: { $in: userIds } })
      .select("user module completionPercentage completedAt")
      .lean(),
  ]);

  const byParticipant = new Map();
  for (const id of userIds) {
    const pid = pseudonymousId(id, ethicsApprovalRef.trim(), salt);
    byParticipant.set(String(id), {
      participantId: pid,
      preTest: null,
      postTest: null,
      modulesCompleted: 0,
    });
  }

  for (const a of attempts) {
    const entry = byParticipant.get(String(a.user));
    if (!entry) continue;
    const summary = { percentage: a.percentage, passed: a.passed, submittedAt: a.submittedAt };
    if (preQuizId && String(a.quiz) === String(preQuizId)) entry.preTest = summary;
    if (postQuizId && String(a.quiz) === String(postQuizId)) entry.postTest = summary;
  }

  for (const p of progressRows) {
    const entry = byParticipant.get(String(p.user));
    if (entry && p.completedAt) entry.modulesCompleted += 1;
  }

  return {
    ethicsApprovalRef: ethicsApprovalRef.trim(),
    exportedAt: new Date().toISOString(),
    participantCount: byParticipant.size,
    records: [...byParticipant.values()],
  };
};
