import { listAssignments } from "../assignments/assignment.service.js";
import { listMyCertificatesAndBadges } from "../certificates/certificate.service.js";
import { moduleVisibilityFilter } from "../learning/learning.access.js";
import { MODULE_STATUSES } from "../learning/learning.constants.js";
import LearningModule from "../learning/learningModule.model.js";
import LearningProgress from "../progress/progress.model.js";
import { ATTEMPT_STATUSES } from "../quizzes/quiz.constants.js";
import QuizAttempt from "../quizzes/quizAttempt.model.js";
import { ROLES } from "../users/user.roles.js";
import SimulationRun from "../simulations/simulationRun.model.js";

export const getLearnerHome = async (user) => {
  const visibleFilter = { $and: [moduleVisibilityFilter(user), { status: MODULE_STATUSES.PUBLISHED }] };

  const [progressDocs, recentQuizzes, recentSimulations, visibleModules, certsAndBadges, assignmentsData] =
    await Promise.all([
      LearningProgress.find({ user: user._id })
        .populate("module", "title category difficulty estimatedDuration")
        .sort({ lastAccessedAt: -1 })
        .limit(50)
        .lean(),
      QuizAttempt.find({ user: user._id, status: ATTEMPT_STATUSES.SUBMITTED })
        .populate("quiz", "title")
        .sort({ submittedAt: -1, createdAt: -1 })
        .limit(5)
        .lean(),
      SimulationRun.find({ user: user._id })
        .populate("simulation", "title")
        .sort({ updatedAt: -1 })
        .limit(5)
        .lean(),
      LearningModule.find(visibleFilter).select("title category difficulty estimatedDuration").limit(30).lean(),
      listMyCertificatesAndBadges(user),
      user.role === ROLES.STUDENT && user.institution
        ? listAssignments(user, { page: 1, limit: 20 })
        : Promise.resolve({ items: [] }),
    ]);

  const startedIds = new Set(progressDocs.map((p) => String(p.module?._id ?? p.module)));

  const continueLearning = progressDocs
    .filter((p) => !p.completedAt && (p.completionPercentage ?? 0) > 0)
    .slice(0, 5)
    .map((p) => ({
      moduleId: String(p.module?._id ?? p.module),
      title: p.module?.title ?? "Module",
      category: p.module?.category ?? null,
      completionPercentage: p.completionPercentage ?? 0,
      lastAccessedAt: p.lastAccessedAt,
    }));

  const completedModules = progressDocs
    .filter((p) => Boolean(p.completedAt))
    .map((p) => ({
      moduleId: String(p.module?._id ?? p.module),
      title: p.module?.title ?? "Module",
      category: p.module?.category ?? null,
      completedAt: p.completedAt,
    }));

  const suggestedModules = visibleModules
    .filter((m) => !startedIds.has(String(m._id)))
    .slice(0, 6)
    .map((m) => ({
      moduleId: String(m._id),
      title: m.title,
      category: m.category,
      difficulty: m.difficulty,
      estimatedDuration: m.estimatedDuration,
    }));

  return {
    isPublicLearner: !user.institution,
    continueLearning,
    assignments: assignmentsData.items,
    recentQuizzes: recentQuizzes.map((q) => ({
      attemptId: String(q._id),
      quizTitle: q.quiz?.title ?? "Quiz",
      percentage: q.percentage,
      passed: q.passed,
      submittedAt: q.submittedAt,
    })),
    recentSimulations: recentSimulations.map((s) => ({
      runId: String(s._id),
      simulationTitle: s.simulation?.title ?? "Simulation",
      status: s.status,
      pointsEarned: s.pointsEarned,
      maxPoints: s.maxPoints,
      outcome: s.outcome ?? null,
    })),
    completedModules,
    suggestedModules,
    certificates: certsAndBadges.certificates,
    badges: certsAndBadges.badges,
  };
};
