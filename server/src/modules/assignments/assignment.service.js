import ApiError from "../../utils/ApiError.js";
import { paginate } from "../../utils/pagination.js";
import { assertInstitutionAccess, institutionFilter } from "../../utils/institutionScope.js";
import Class from "../classes/class.model.js";
import { CLASS_STATUSES } from "../classes/class.constants.js";
import LearningModule from "../learning/learningModule.model.js";
import { MODULE_STATUSES, SCOPES } from "../learning/learning.constants.js";
import Quiz from "../quizzes/quiz.model.js";
import { ATTEMPT_STATUSES, QUIZ_STATUSES } from "../quizzes/quiz.constants.js";
import QuizAttempt from "../quizzes/quizAttempt.model.js";
import Simulation from "../simulations/simulation.model.js";
import { RUN_STATUSES, SIMULATION_STATUSES } from "../simulations/simulation.constants.js";
import SimulationRun from "../simulations/simulationRun.model.js";
import LearningProgress from "../progress/progress.model.js";
import { ROLES } from "../users/user.roles.js";
import Assignment, { ASSIGNMENT_CONTENT_TYPES } from "./assignment.model.js";

const DUE_SOON_MS = 3 * 24 * 60 * 60 * 1000;

const assertContentAssignable = async (institutionId, contentType, contentId) => {
  if (contentType === ASSIGNMENT_CONTENT_TYPES.MODULE) {
    const doc = await LearningModule.findById(contentId).select("title scope institution status").lean();
    if (!doc) throw ApiError.notFound("Module not found");
    if (doc.status !== MODULE_STATUSES.PUBLISHED) {
      throw ApiError.badRequest("Draft or unreviewed modules cannot be assigned");
    }
    if (doc.scope === SCOPES.INSTITUTION && String(doc.institution) !== String(institutionId)) {
      throw ApiError.forbidden("Cannot assign content from another institution");
    }
    return doc.title;
  }

  if (contentType === ASSIGNMENT_CONTENT_TYPES.QUIZ) {
    const doc = await Quiz.findById(contentId).select("title scope institution status").lean();
    if (!doc) throw ApiError.notFound("Quiz not found");
    if (doc.status !== QUIZ_STATUSES.PUBLISHED) {
      throw ApiError.badRequest("Draft or unreviewed quizzes cannot be assigned");
    }
    if (doc.scope === SCOPES.INSTITUTION && String(doc.institution) !== String(institutionId)) {
      throw ApiError.forbidden("Cannot assign content from another institution");
    }
    return doc.title;
  }

  const doc = await Simulation.findById(contentId).select("title scope institution status").lean();
  if (!doc) throw ApiError.notFound("Simulation not found");
  if (doc.status !== SIMULATION_STATUSES.PUBLISHED) {
    throw ApiError.badRequest("Draft or unreviewed simulations cannot be assigned");
  }
  if (doc.scope === SCOPES.INSTITUTION && String(doc.institution) !== String(institutionId)) {
    throw ApiError.forbidden("Cannot assign content from another institution");
  }
  return doc.title;
};

const computeDueStatus = (dueAt, isDone, nowMs = Date.now()) => {
  if (isDone) return "done";
  if (!dueAt) return "assigned";
  const dueMs = new Date(dueAt).getTime();
  if (dueMs < nowMs) return "overdue";
  if (dueMs - nowMs <= DUE_SOON_MS) return "due_soon";
  return "assigned";
};

export const createAssignment = async (user, { classId, contentType, contentId, dueAt = null }) => {
  const cls = await Class.findById(classId).select("institution teachers status").lean();
  if (!cls) throw ApiError.notFound("Class not found");
  assertInstitutionAccess(user, cls.institution);

  if (user.role === ROLES.TEACHER && !cls.teachers.some((t) => String(t) === String(user._id))) {
    throw ApiError.forbidden("You are not assigned to this class");
  }
  if (cls.status !== CLASS_STATUSES.ACTIVE) {
    throw ApiError.conflict("Cannot assign work to an archived class");
  }

  await assertContentAssignable(cls.institution, contentType, contentId);

  try {
    return await Assignment.create({
      institution: cls.institution,
      classId: cls._id,
      contentType,
      contentId,
      dueAt,
      assignedBy: user._id,
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw ApiError.conflict("This item is already assigned to this class");
    }
    throw err;
  }
};

export const listAssignments = async (user, { classId, page, limit }) => {
  if (user.role === ROLES.STUDENT) {
    const classFilter = { students: user._id, ...(classId && { _id: classId }) };
    const classes = await Class.find(classFilter).select("_id name").lean();
    const classIds = classes.map((c) => c._id);
    if (!classIds.length) {
      return { items: [], pagination: { page, limit, total: 0 } };
    }

    const { items, pagination } = await paginate(
      Assignment,
      { classId: { $in: classIds } },
      { page, limit, sort: { dueAt: 1, createdAt: -1 } }
    );

    const moduleIds = items.filter((a) => a.contentType === "module").map((a) => a.contentId);
    const quizIds = items.filter((a) => a.contentType === "quiz").map((a) => a.contentId);
    const simIds = items.filter((a) => a.contentType === "simulation").map((a) => a.contentId);

    const [completedProgress, submittedAttempts, completedRuns] = await Promise.all([
      moduleIds.length
        ? LearningProgress.find({ user: user._id, module: { $in: moduleIds }, completedAt: { $ne: null } })
            .select("module")
            .lean()
        : [],
      quizIds.length
        ? QuizAttempt.find({ user: user._id, quiz: { $in: quizIds }, status: ATTEMPT_STATUSES.SUBMITTED })
            .select("quiz")
            .lean()
        : [],
      simIds.length
        ? SimulationRun.find({ user: user._id, simulation: { $in: simIds }, status: RUN_STATUSES.COMPLETED })
            .select("simulation")
            .lean()
        : [],
    ]);

    const doneModules = new Set(completedProgress.map((r) => String(r.module)));
    const doneQuizzes = new Set(submittedAttempts.map((r) => String(r.quiz)));
    const doneSims = new Set(completedRuns.map((r) => String(r.simulation)));
    const classMap = new Map(classes.map((c) => [String(c._id), c.name]));

    const enriched = items.map((a) => {
      const idStr = String(a.contentId);
      const isDone =
        a.contentType === "module"
          ? doneModules.has(idStr)
          : a.contentType === "quiz"
            ? doneQuizzes.has(idStr)
            : doneSims.has(idStr);
      return {
        ...a,
        className: classMap.get(String(a.classId)) ?? "",
        isDone,
        status: computeDueStatus(a.dueAt, isDone),
      };
    });

    return { items: enriched, pagination };
  }

  // Teacher / Institution Admin / Super Admin
  const scope = institutionFilter(user);
  const clsFilter = { ...scope, ...(classId && { _id: classId }) };
  if (user.role === ROLES.TEACHER) clsFilter.teachers = user._id;

  const classes = await Class.find(clsFilter).select("_id name students").lean();
  const classIds = classes.map((c) => c._id);
  if (!classIds.length) {
    return { items: [], pagination: { page, limit, total: 0 } };
  }

  const { items, pagination } = await paginate(
    Assignment,
    { classId: { $in: classIds } },
    { page, limit, sort: { createdAt: -1 } }
  );

  const classMap = new Map(classes.map((c) => [String(c._id), c]));
  const enriched = await Promise.all(
    items.map(async (a) => {
      const cls = classMap.get(String(a.classId));
      const studentIds = cls?.students ?? [];
      const totalStudents = studentIds.length;
      let completedCount = 0;

      if (totalStudents > 0) {
        if (a.contentType === "module") {
          completedCount = await LearningProgress.countDocuments({
            user: { $in: studentIds },
            module: a.contentId,
            completedAt: { $ne: null },
          });
        } else if (a.contentType === "quiz") {
          const users = await QuizAttempt.distinct("user", {
            user: { $in: studentIds },
            quiz: a.contentId,
            status: ATTEMPT_STATUSES.SUBMITTED,
          });
          completedCount = users.length;
        } else {
          const users = await SimulationRun.distinct("user", {
            user: { $in: studentIds },
            simulation: a.contentId,
            status: RUN_STATUSES.COMPLETED,
          });
          completedCount = users.length;
        }
      }

      return {
        ...a,
        className: cls?.name ?? "",
        completedCount,
        totalStudents,
        completionRatePct: totalStudents ? Math.round((completedCount / totalStudents) * 1000) / 10 : 0,
      };
    })
  );

  return { items: enriched, pagination };
};
