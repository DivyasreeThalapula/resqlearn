import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
import { assertInstitutionAccess, institutionFilter } from "../../utils/institutionScope.js";
import Class from "../classes/class.model.js";
import { CLASS_STATUSES } from "../classes/class.constants.js";
import Institution from "../institutions/institution.model.js";
import LearningModule from "../learning/learningModule.model.js";
import LearningProgress from "../progress/progress.model.js";
import QuizAttempt from "../quizzes/quizAttempt.model.js";
import { ATTEMPT_STATUSES } from "../quizzes/quiz.constants.js";
import SimulationRun from "../simulations/simulationRun.model.js";
import { RUN_STATUSES } from "../simulations/simulation.constants.js";
import User from "../users/user.model.js";
import { ROLES } from "../users/user.roles.js";
import { normalizedDateRange } from "./report.schemas.js";

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

const buildDateFilter = (field, { fromDate, toDate }) => {
  if (!fromDate && !toDate) return {};
  const range = {};
  if (fromDate) range.$gte = fromDate;
  if (toDate) range.$lte = toDate;
  return { [field]: range };
};

const buildInstitutionScopeFilter = (institutionId) => {
  if (!institutionId) return {};
  return { institution: toObjectId(institutionId) };
};

const round1 = (value) =>
  value === null || value === undefined ? null : Math.round(value * 10) / 10;

async function aggregateStudentMetrics(studentObjectIds, dateRange, institutionId = null) {
  if (studentObjectIds.length === 0) {
    return { progressMap: new Map(), quizMap: new Map(), simMap: new Map() };
  }

  const instFilter = buildInstitutionScopeFilter(institutionId);
  const progressMatch = {
    user: { $in: studentObjectIds },
    ...instFilter,
    ...buildDateFilter("lastAccessedAt", dateRange),
  };
  const quizMatch = {
    user: { $in: studentObjectIds },
    ...instFilter,
    status: ATTEMPT_STATUSES.SUBMITTED,
    ...buildDateFilter("submittedAt", dateRange),
  };
  const simMatch = {
    user: { $in: studentObjectIds },
    ...instFilter,
    ...buildDateFilter("startedAt", dateRange),
  };

  const [progressRows, quizRows, simRows] = await Promise.all([
    LearningProgress.aggregate([
      { $match: progressMatch },
      {
        $group: {
          _id: "$user",
          modulesStarted: { $sum: 1 },
          modulesCompleted: {
            $sum: { $cond: [{ $ne: ["$completedAt", null] }, 1, 0] },
          },
          avgCompletionPct: { $avg: "$completionPercentage" },
          lastActiveAt: { $max: "$lastAccessedAt" },
        },
      },
    ]),
    QuizAttempt.aggregate([
      { $match: quizMatch },
      {
        $group: {
          _id: "$user",
          quizAttempts: { $sum: 1 },
          quizScoreSum: { $sum: "$percentage" },
          quizPassedCount: { $sum: { $cond: [{ $eq: ["$passed", true] }, 1, 0] } },
          lastActiveAt: { $max: "$submittedAt" },
        },
      },
    ]),
    SimulationRun.aggregate([
      { $match: simMatch },
      {
        $group: {
          _id: "$user",
          runsStarted: { $sum: 1 },
          runsCompleted: {
            $sum: { $cond: [{ $eq: ["$status", RUN_STATUSES.COMPLETED] }, 1, 0] },
          },
          runsInProgress: {
            $sum: { $cond: [{ $eq: ["$status", RUN_STATUSES.IN_PROGRESS] }, 1, 0] },
          },
          scoredRunsCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$status", RUN_STATUSES.COMPLETED] },
                    { $gt: ["$maxPoints", 0] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          scoreRatioSum: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$status", RUN_STATUSES.COMPLETED] },
                    { $gt: ["$maxPoints", 0] },
                  ],
                },
                { $multiply: [{ $divide: ["$pointsEarned", "$maxPoints"] }, 100] },
                0,
              ],
            },
          },
          lastActiveAt: { $max: { $ifNull: ["$completedAt", "$updatedAt"] } },
        },
      },
    ]),
  ]);

  return {
    progressMap: new Map(progressRows.map((r) => [String(r._id), r])),
    quizMap: new Map(quizRows.map((r) => [String(r._id), r])),
    simMap: new Map(simRows.map((r) => [String(r._id), r])),
  };
}

function summarizeStudents(studentIds, progressMap, quizMap, simMap) {
  let modulesStarted = 0;
  let modulesCompleted = 0;
  let quizAttempts = 0;
  let quizScoreSum = 0;
  let quizPassed = 0;
  let runsStarted = 0;
  let runsCompleted = 0;
  let runsInProgress = 0;
  let scoredRunsCount = 0;
  let scoreRatioSum = 0;
  let lastActiveAt = null;

  for (const id of studentIds) {
    const p = progressMap.get(id);
    const q = quizMap.get(id);
    const s = simMap.get(id);
    if (p) {
      modulesStarted += p.modulesStarted;
      modulesCompleted += p.modulesCompleted;
      if (p.lastActiveAt && (!lastActiveAt || p.lastActiveAt > lastActiveAt)) {
        lastActiveAt = p.lastActiveAt;
      }
    }
    if (q) {
      quizAttempts += q.quizAttempts;
      quizScoreSum += q.quizScoreSum ?? 0;
      quizPassed += q.quizPassedCount;
      if (q.lastActiveAt && (!lastActiveAt || q.lastActiveAt > lastActiveAt)) {
        lastActiveAt = q.lastActiveAt;
      }
    }
    if (s) {
      runsStarted += s.runsStarted;
      runsCompleted += s.runsCompleted;
      runsInProgress += s.runsInProgress;
      scoredRunsCount += s.scoredRunsCount ?? 0;
      scoreRatioSum += s.scoreRatioSum ?? 0;
      if (s.lastActiveAt && (!lastActiveAt || s.lastActiveAt > lastActiveAt)) {
        lastActiveAt = s.lastActiveAt;
      }
    }
  }

  return {
    modulesStarted,
    modulesCompleted,
    moduleCompletionRatePct: modulesStarted ? round1((modulesCompleted / modulesStarted) * 100) : 0,
    quizAttempts,
    quizAvgPct: quizAttempts ? round1(quizScoreSum / quizAttempts) : null,
    quizPassRatePct: quizAttempts ? round1((quizPassed / quizAttempts) * 100) : null,
    simulationRunsStarted: runsStarted,
    simulationRunsCompleted: runsCompleted,
    simulationRunsInProgress: runsInProgress,
    simulationCompletionRatePct: runsStarted ? round1((runsCompleted / runsStarted) * 100) : 0,
    simulationAvgScorePct: scoredRunsCount ? round1(scoreRatioSum / scoredRunsCount) : null,
    lastActiveAt,
  };
}

export const getTeacherClassesOverview = async (user, query) => {
  const scope = institutionFilter(user);
  const filter = { ...scope, teachers: user._id };
  if (query.status && query.status !== "all") filter.status = query.status;

  const skip = (query.page - 1) * query.limit;
  const [classes, total] = await Promise.all([
    Class.find(filter)
      .select("name gradeOrYear academicYear status students teachers updatedAt")
      .sort({ academicYear: -1, name: 1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    Class.countDocuments(filter),
  ]);

  const uniqueStudentIds = [
    ...new Set(classes.flatMap((c) => (c.students || []).map((id) => String(id)))),
  ].map(toObjectId);

  const dateRange = normalizedDateRange(query);
  const { progressMap, quizMap, simMap } = await aggregateStudentMetrics(
    uniqueStudentIds,
    dateRange,
    scope.institution ?? null
  );

  const items = classes.map((cls) => {
    const sIds = (cls.students || []).map(String);
    const metrics = summarizeStudents(sIds, progressMap, quizMap, simMap);
    return {
      id: String(cls._id),
      name: cls.name,
      gradeOrYear: cls.gradeOrYear,
      academicYear: cls.academicYear,
      status: cls.status,
      studentCount: sIds.length,
      ...metrics,
    };
  });

  return {
    classes: items,
    pagination: { page: query.page, limit: query.limit, total },
  };
};

export const getTeacherClassReport = async (user, classId, query) => {
  const scope = institutionFilter(user);
  const skip = (query.page - 1) * query.limit;

  const meta = await Class.findOne(
    { _id: classId, ...scope, teachers: user._id },
    { name: 1, gradeOrYear: 1, academicYear: 1, status: 1, studentCount: { $size: "$students" } }
  ).lean();

  if (!meta) throw ApiError.notFound("Class not found");

  const pagedClass = await Class.findOne(
    { _id: classId, ...scope, teachers: user._id },
    { students: { $slice: [skip, query.limit] } }
  )
    .populate({ path: "students", select: "name email isActive", options: { lean: true } })
    .lean();

  const studentDocs = (pagedClass?.students || []).filter((s) => s && s._id);
  const pagedIds = studentDocs.map((s) => toObjectId(s._id));

  const dateRange = normalizedDateRange(query);
  const { progressMap, quizMap, simMap } = await aggregateStudentMetrics(
    pagedIds,
    dateRange,
    scope.institution ?? null
  );

  const students = studentDocs.map((student) => {
    const id = String(student._id);
    const p = progressMap.get(id);
    const q = quizMap.get(id);
    const s = simMap.get(id);
    const dates = [p?.lastActiveAt, q?.lastActiveAt, s?.lastActiveAt].filter(Boolean);
    const lastActiveAt = dates.length
      ? new Date(Math.max(...dates.map((d) => new Date(d).getTime())))
      : null;

    const modulesStarted = p?.modulesStarted ?? 0;
    const modulesCompleted = p?.modulesCompleted ?? 0;
    const quizAttempts = q?.quizAttempts ?? 0;
    const runsStarted = s?.runsStarted ?? 0;
    const runsCompleted = s?.runsCompleted ?? 0;
    const runsInProgress = s?.runsInProgress ?? 0;

    return {
      studentId: id,
      name: student.name,
      email: student.email,
      modulesStarted,
      modulesCompleted,
      moduleCompletionRatePct: modulesStarted ? round1((modulesCompleted / modulesStarted) * 100) : 0,
      avgModuleCompletionPct: round1(p?.avgCompletionPct ?? 0),
      quizAttempts,
      quizAvgPct: quizAttempts ? round1(q.quizScoreSum / quizAttempts) : null,
      quizPassRatePct: quizAttempts ? round1((q.quizPassedCount / quizAttempts) * 100) : null,
      simulationRunsStarted: runsStarted,
      simulationRunsCompleted: runsCompleted,
      simulationRunsInProgress: runsInProgress,
      simulationAvgScorePct:
        s?.scoredRunsCount ? round1(s.scoreRatioSum / s.scoredRunsCount) : null,
      lastActiveAt,
    };
  });

  return {
    class: {
      id: String(meta._id),
      name: meta.name,
      gradeOrYear: meta.gradeOrYear,
      academicYear: meta.academicYear,
      status: meta.status,
    },
    students,
    pagination: { page: query.page, limit: query.limit, total: meta.studentCount ?? 0 },
  };
};

export const getTeacherStudentDetail = async (user, classId, studentId, query) => {
  const scope = institutionFilter(user);
  const cls = await Class.findOne({
    _id: classId,
    ...scope,
    teachers: user._id,
    students: toObjectId(studentId),
  }).lean();

  if (!cls) throw ApiError.notFound("Student not found in your assigned classes");

  const student = await User.findOne({
    _id: studentId,
    ...scope,
    role: ROLES.STUDENT,
  })
    .select("name email")
    .lean();

  if (!student) throw ApiError.notFound("Student not found");

  const instFilter = buildInstitutionScopeFilter(cls.institution);
  const dateRange = normalizedDateRange(query);

  const progressFilter = {
    user: toObjectId(studentId),
    ...instFilter,
    ...buildDateFilter("lastAccessedAt", dateRange),
  };
  const quizFilter = {
    user: toObjectId(studentId),
    ...instFilter,
    ...buildDateFilter("submittedAt", dateRange),
  };
  const simFilter = {
    user: toObjectId(studentId),
    ...instFilter,
    ...buildDateFilter("startedAt", dateRange),
  };

  const [modulesProgress, quizAttempts, simulationRuns] = await Promise.all([
    LearningProgress.find(progressFilter)
      .populate("module", "title status")
      .sort({ lastAccessedAt: -1 })
      .limit(200)
      .lean(),
    QuizAttempt.find(quizFilter)
      .populate("quiz", "title passingScore")
      .sort({ submittedAt: -1, createdAt: -1 })
      .limit(200)
      .lean(),
    SimulationRun.find(simFilter)
      .populate("simulation", "title")
      .sort({ startedAt: -1, createdAt: -1 })
      .limit(200)
      .lean(),
  ]);

  return {
    class: { id: String(cls._id), name: cls.name, academicYear: cls.academicYear },
    student: { id: String(student._id), name: student.name, email: student.email },
    modulesProgress: modulesProgress.map((p) => ({
      moduleId: String(p.module?._id ?? p.module),
      title: p.module?.title ?? "Module",
      completionPercentage: p.completionPercentage,
      completedLessonsCount: p.completedLessons?.length ?? 0,
      lastAccessedAt: p.lastAccessedAt,
      completedAt: p.completedAt,
    })),
    quizAttempts: quizAttempts.map((q) => ({
      attemptId: String(q._id),
      quizId: String(q.quiz?._id ?? q.quiz),
      title: q.quiz?.title ?? "Quiz",
      status: q.status,
      percentage: q.percentage,
      passed: q.passed,
      submittedAt: q.submittedAt,
    })),
    simulationRuns: simulationRuns.map((s) => ({
      runId: String(s._id),
      simulationId: String(s.simulation?._id ?? s.simulation),
      title: s.simulation?.title ?? "Simulation",
      status: s.status,
      pointsEarned: s.pointsEarned,
      maxPoints: s.maxPoints,
      outcome: s.outcome ?? null,
      startedAt: s.startedAt,
      completedAt: s.completedAt,
    })),
  };
};

export const getInstitutionReport = async (user, query) => {
  if (query.institutionId && user.role !== ROLES.SUPER_ADMIN) {
    assertInstitutionAccess(user, query.institutionId);
  }
  const scope = institutionFilter(user);
  const classFilter = { ...scope };
  if (query.classId) classFilter._id = toObjectId(query.classId);

  const skip = (query.page - 1) * query.limit;
  const [allMatchingClasses, pagedClasses] = await Promise.all([
    Class.find(classFilter)
      .select("_id name gradeOrYear academicYear status students teachers")
      .sort({ academicYear: -1, name: 1 })
      .lean(),
    Class.find(classFilter)
      .select("_id name gradeOrYear academicYear status students teachers")
      .sort({ academicYear: -1, name: 1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
  ]);

  // Deduplicate student IDs across ALL matching classes so summary totals are
  // independent of class pagination and never double-count multi-class students.
  const allUniqueStudentIds = [
    ...new Set(allMatchingClasses.flatMap((c) => (c.students || []).map(String))),
  ].map(toObjectId);

  const dateRange = normalizedDateRange(query);
  const { progressMap, quizMap, simMap } = await aggregateStudentMetrics(
    allUniqueStudentIds,
    dateRange,
    scope.institution ?? null
  );

  const summaryMetrics = summarizeStudents(
    allUniqueStudentIds.map(String),
    progressMap,
    quizMap,
    simMap
  );

  const classRows = pagedClasses.map((cls) => {
    const sIds = (cls.students || []).map(String);
    const metrics = summarizeStudents(sIds, progressMap, quizMap, simMap);
    return {
      id: String(cls._id),
      name: cls.name,
      gradeOrYear: cls.gradeOrYear,
      academicYear: cls.academicYear,
      status: cls.status,
      studentCount: sIds.length,
      teacherCount: (cls.teachers || []).length,
      ...metrics,
    };
  });

  return {
    summary: {
      classesCount: allMatchingClasses.length,
      uniqueStudentsCount: allUniqueStudentIds.length,
      ...summaryMetrics,
    },
    classes: classRows,
    pagination: { page: query.page, limit: query.limit, total: allMatchingClasses.length },
  };
};

export const getPlatformReport = async (query) => {
  const dateRange = normalizedDateRange(query);
  const simDateFilter = buildDateFilter("startedAt", dateRange);

  const [
    institutionsTotal,
    institutionsActive,
    teachersTotal,
    studentsTotal,
    classesTotal,
    classesActive,
    modulesTotal,
    progressRecords,
    quizAttempts,
    simulationRunsStarted,
    simulationRunsCompleted,
    simulationRunsInProgress,
  ] = await Promise.all([
    Institution.countDocuments({}),
    Institution.countDocuments({ isActive: true }),
    User.countDocuments({ role: ROLES.TEACHER, isActive: true, anonymisedAt: null }),
    User.countDocuments({ role: ROLES.STUDENT, isActive: true, anonymisedAt: null }),
    Class.countDocuments({}),
    Class.countDocuments({ status: CLASS_STATUSES.ACTIVE }),
    LearningModule.countDocuments({}),
    LearningProgress.countDocuments(buildDateFilter("lastAccessedAt", dateRange)),
    QuizAttempt.countDocuments({
      status: ATTEMPT_STATUSES.SUBMITTED,
      ...buildDateFilter("submittedAt", dateRange),
    }),
    SimulationRun.countDocuments(simDateFilter),
    SimulationRun.countDocuments({ status: RUN_STATUSES.COMPLETED, ...simDateFilter }),
    SimulationRun.countDocuments({ status: RUN_STATUSES.IN_PROGRESS, ...simDateFilter }),
  ]);

  return {
    totals: {
      institutionsTotal,
      institutionsActive,
      teachersTotal,
      studentsTotal,
      classesTotal,
      classesActive,
      modulesTotal,
    },
    activity: {
      progressRecords,
      quizAttempts,
      simulationRunsStarted,
      simulationRunsCompleted,
      simulationRunsInProgress,
    },
  };
};
