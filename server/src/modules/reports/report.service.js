import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
import Class from "../classes/class.model.js";
import LearningProgress from "../progress/progress.model.js";
import QuizAttempt from "../quizzes/quizAttempt.model.js";
import SimulationRun from "../simulations/simulationRun.model.js";
import { ROLES } from "../users/user.roles.js";
import User from "../users/user.model.js";

const { ObjectId } = mongoose.Types;

const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

const buildDateFilter = (field, { from, to } = {}) => {
  if (!from && !to) return {};
  const range = {};
  if (from) range.$gte = new Date(from);
  if (to) range.$lte = new Date(to);
  return { [field]: range };
};

const emptyOutcomes = () => ({ safe: 0, partial: 0, unsafe: 0 });

/**
 * Shared server-side aggregation helper for a list of user IDs (and optional
 * institution/date filters). Used by both teacher and admin reports.
 */
const aggregateForUsers = async ({ institutionId, userIds, from, to }) => {
  if (userIds && userIds.length === 0) {
    return {
      modules: { avgCompletionPercentage: 0, completedCount: 0, recordsCount: 0 },
      quizzes: { completedAttempts: 0, avgPercentage: 0, passRatePercentage: 0 },
      simulations: { completedRuns: 0, outcomes: emptyOutcomes() },
    };
  }

  const baseMatch = {};
  if (institutionId) baseMatch.institution = new ObjectId(String(institutionId));
  if (userIds) baseMatch.user = { $in: userIds.map((id) => new ObjectId(String(id))) };

  const progressMatch = {
    ...baseMatch,
    ...buildDateFilter("lastAccessedAt", { from, to }),
  };

  const quizMatch = {
    ...baseMatch,
    status: { $in: ["submitted", "expired", "completed"] },
    percentage: { $ne: null },
    ...buildDateFilter("submittedAt", { from, to }),
  };

  const simMatch = {
    ...baseMatch,
    status: "completed",
    ...buildDateFilter("completedAt", { from, to }),
  };

  const [progressAgg, quizAgg, simAgg] = await Promise.all([
    LearningProgress.aggregate([
      { $match: progressMatch },
      {
        $group: {
          _id: null,
          avgCompletion: { $avg: "$completionPercentage" },
          completedCount: {
            $sum: { $cond: [{ $ne: ["$completedAt", null] }, 1, 0] },
          },
          recordsCount: { $sum: 1 },
        },
      },
    ]),
    QuizAttempt.aggregate([
      { $match: quizMatch },
      {
        $group: {
          _id: null,
          completedAttempts: { $sum: 1 },
          avgPercentage: { $avg: "$percentage" },
          passedCount: { $sum: { $cond: [{ $eq: ["$passed", true] }, 1, 0] } },
        },
      },
    ]),
    SimulationRun.aggregate([
      { $match: simMatch },
      {
        $group: {
          _id: "$outcome",
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const p = progressAgg[0];
  const q = quizAgg[0];
  const outcomes = emptyOutcomes();
  let completedRuns = 0;

  for (const row of simAgg) {
    completedRuns += row.count;
    if (row._id && Object.hasOwn(outcomes, row._id)) {
      outcomes[row._id] = row.count;
    }
  }

  return {
    modules: {
      avgCompletionPercentage: p ? round1(p.avgCompletion) : 0,
      completedCount: p ? p.completedCount : 0,
      recordsCount: p ? p.recordsCount : 0,
    },
    quizzes: {
      completedAttempts: q ? q.completedAttempts : 0,
      avgPercentage: q ? round1(q.avgPercentage) : 0,
      passRatePercentage:
        q && q.completedAttempts > 0 ? round1((q.passedCount / q.completedAttempts) * 100) : 0,
    },
    simulations: {
      completedRuns,
      outcomes,
    },
  };
};

/** Per-student summary for a single class (teachers & admins). */
export const getClassSummaryReport = async (institutionId, classId, user, { from, to } = {}) => {
  const classFilter = { _id: classId, institution: institutionId };
  if (user.role === ROLES.TEACHER) {
    classFilter.teachers = user._id;
  }

  const cls = await Class.findOne(classFilter).populate("students", "name email");
  if (!cls) throw ApiError.notFound("Class not found");

  const studentIds = cls.students.map((s) => s._id);
  const objectIds = studentIds.map((id) => new ObjectId(String(id)));
  const instId = new ObjectId(String(institutionId));

  const [progressByUser, quizByUser, simByUser] = await Promise.all([
    LearningProgress.aggregate([
      {
        $match: {
          institution: instId,
          user: { $in: objectIds },
          ...buildDateFilter("lastAccessedAt", { from, to }),
        },
      },
      {
        $group: {
          _id: "$user",
          avgCompletion: { $avg: "$completionPercentage" },
          completedCount: { $sum: { $cond: [{ $ne: ["$completedAt", null] }, 1, 0] } },
          lastActiveAt: { $max: "$lastAccessedAt" },
        },
      },
    ]),
    QuizAttempt.aggregate([
      {
        $match: {
          institution: instId,
          user: { $in: objectIds },
          status: { $in: ["submitted", "expired", "completed"] },
          percentage: { $ne: null },
          ...buildDateFilter("submittedAt", { from, to }),
        },
      },
      {
        $group: {
          _id: "$user",
          completedAttempts: { $sum: 1 },
          avgPercentage: { $avg: "$percentage" },
          passedCount: { $sum: { $cond: [{ $eq: ["$passed", true] }, 1, 0] } },
          lastActiveAt: { $max: "$submittedAt" },
        },
      },
    ]),
    SimulationRun.aggregate([
      {
        $match: {
          institution: instId,
          user: { $in: objectIds },
          status: "completed",
          ...buildDateFilter("completedAt", { from, to }),
        },
      },
      {
        $group: {
          _id: { user: "$user", outcome: "$outcome" },
          count: { $sum: 1 },
          lastActiveAt: { $max: "$completedAt" },
        },
      },
    ]),
  ]);

  const progressMap = new Map(progressByUser.map((r) => [String(r._id), r]));
  const quizMap = new Map(quizByUser.map((r) => [String(r._id), r]));
  const simMap = new Map();

  for (const r of simByUser) {
    const uid = String(r._id.user);
    if (!simMap.has(uid)) {
      simMap.set(uid, { completedRuns: 0, outcomes: emptyOutcomes(), lastActiveAt: null });
    }
    const entry = simMap.get(uid);
    entry.completedRuns += r.count;
    if (r._id.outcome && Object.hasOwn(entry.outcomes, r._id.outcome)) {
      entry.outcomes[r._id.outcome] = r.count;
    }
    if (r.lastActiveAt && (!entry.lastActiveAt || r.lastActiveAt > entry.lastActiveAt)) {
      entry.lastActiveAt = r.lastActiveAt;
    }
  }

  const students = cls.students.map((student) => {
    const uid = String(student._id);
    const p = progressMap.get(uid);
    const q = quizMap.get(uid);
    const s = simMap.get(uid) ?? { completedRuns: 0, outcomes: emptyOutcomes(), lastActiveAt: null };

    const dates = [p?.lastActiveAt, q?.lastActiveAt, s?.lastActiveAt].filter(Boolean);
    const lastActiveAt = dates.length > 0 ? new Date(Math.max(...dates.map((d) => d.getTime()))) : null;

    return {
      studentId: student._id,
      name: student.name,
      email: student.email,
      modules: {
        avgCompletionPercentage: p ? round1(p.avgCompletion) : 0,
        completedCount: p ? p.completedCount : 0,
      },
      quizzes: {
        completedAttempts: q ? q.completedAttempts : 0,
        avgPercentage: q ? round1(q.avgPercentage) : 0,
        passRatePercentage:
          q && q.completedAttempts > 0 ? round1((q.passedCount / q.completedAttempts) * 100) : 0,
      },
      simulations: {
        completedRuns: s.completedRuns,
        outcomes: s.outcomes,
      },
      lastActiveAt,
    };
  });

  const totals = await aggregateForUsers({ institutionId, userIds: studentIds, from, to });

  return {
    class: {
      id: cls._id,
      name: cls.name,
      gradeOrYear: cls.gradeOrYear,
      academicYear: cls.academicYear,
    },
    studentCount: students.length,
    totals,
    students,
  };
};

/** Single-student progress and results (teachers scoped strictly to their own classes). */
export const getStudentDetailReport = async (institutionId, studentId, user) => {
  if (user.role === ROLES.TEACHER) {
    const teachesStudent = await Class.exists({
      institution: institutionId,
      teachers: user._id,
      students: studentId,
    });
    if (!teachesStudent) {
      throw ApiError.notFound("Student not found in your classes");
    }
  }

  const student = await User.findOne({
    _id: studentId,
    institution: institutionId,
    role: ROLES.STUDENT,
  }).select("name email isActive");

  if (!student) throw ApiError.notFound("Student not found");

  const [progress, quizAttempts, simulationRuns] = await Promise.all([
    LearningProgress.find({ user: studentId, institution: institutionId })
      .populate("module", "title category difficulty")
      .sort({ lastAccessedAt: -1 }),
    QuizAttempt.find({ user: studentId, institution: institutionId })
      .populate("quiz", "title passingScore")
      .select("quiz attemptNumber status percentage passed scoreObtained totalMarks submittedAt")
      .sort({ createdAt: -1 }),
    SimulationRun.find({ user: studentId, institution: institutionId })
      .populate("simulation", "title")
      .select("simulation runNumber status outcome pointsEarned maxPoints completedAt")
      .sort({ createdAt: -1 }),
  ]);

  return { student, progress, quizAttempts, simulationRuns };
};

/** Institution admin report, optionally filtered by class and date range. */
export const getInstitutionReport = async (institutionId, { classId, from, to } = {}) => {
  let userIds = null;
  let selectedClass = null;

  if (classId) {
    const cls = await Class.findOne({ _id: classId, institution: institutionId }).select(
      "name gradeOrYear academicYear students"
    );
    if (!cls) throw ApiError.notFound("Class not found");
    userIds = cls.students;
    selectedClass = {
      id: cls._id,
      name: cls.name,
      gradeOrYear: cls.gradeOrYear,
      academicYear: cls.academicYear,
    };
  }

  const totalStudents = userIds
    ? userIds.length
    : await User.countDocuments({ institution: institutionId, role: ROLES.STUDENT });

  const summary = await aggregateForUsers({ institutionId, userIds, from, to });

  return {
    institutionId,
    class: selectedClass,
    dateRange: { from: from ?? null, to: to ?? null },
    totalStudents,
    ...summary,
  };
};

/** Super admin platform totals (never exposes individual students). */
export const getPlatformReport = async ({ from, to } = {}) => {
  const [totalStudents, totalTeachers, totalClasses, summary] = await Promise.all([
    User.countDocuments({ role: ROLES.STUDENT }),
    User.countDocuments({ role: ROLES.TEACHER }),
    Class.countDocuments({}),
    aggregateForUsers({ institutionId: null, userIds: null, from, to }),
  ]);

  return {
    dateRange: { from: from ?? null, to: to ?? null },
    totalStudents,
    totalTeachers,
    totalClasses,
    ...summary,
  };
};
