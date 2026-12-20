import crypto from "node:crypto";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { logger } from "../../config/logger.js";
import ApiError from "../../utils/ApiError.js";
import { supportsTransactions, withTransaction } from "../../utils/transaction.js";
import User from "../users/user.model.js";
import { ROLES } from "../users/user.roles.js";
import Class from "./class.model.js";
import JoinCode from "./joinCode.model.js";
import JoinRequest from "./joinRequest.model.js";
import { CLASS_STATUSES, JOIN_REQUEST_STATUSES } from "./class.constants.js";
import { buildTempPasswordCsv, parseCsvText, validateCsvRows } from "./class.csv.js";

const BCRYPT_ROUNDS = 10;

const generateTempPassword = () => `${crypto.randomBytes(6).toString("base64url")}A1!`;
const generateJoinCodeString = () => crypto.randomBytes(4).toString("hex").toUpperCase();

/**
 * Runs `work(session, onUndo)` so that either all of its writes are saved or
 * none are. With transactions (replica set / Atlas) it runs in one, and
 * `onUndo` is unused. On a standalone MongoDB it runs without one, and every
 * write registers its undo step with `onUndo`; if anything fails, the undo
 * steps run in reverse order. Same approach as createInstitution.
 */
const runAtomically = async (work) => {
  if (await supportsTransactions()) return withTransaction((session) => work(session, () => {}));

  logger.warn("MongoDB transactions unavailable; applying class changes with rollback on failure");
  const undoSteps = [];
  try {
    return await work(null, (step) => undoSteps.push(step));
  } catch (error) {
    for (const step of undoSteps.reverse()) {
      await step().catch((undoError) => logger.error({ err: undoError }, "Could not undo part of a failed class change"));
    }
    throw error;
  }
};

/** Verify that all given user IDs exist in this institution with the expected role. */
const assertInstitutionUsers = async (institutionId, userIds, role, label) => {
  if (!userIds || userIds.length === 0) return;
  const uniqueIds = [...new Set(userIds.map(String))];
  const found = await User.countDocuments({
    _id: { $in: uniqueIds },
    institution: institutionId,
    role,
  });
  if (found !== uniqueIds.length) {
    throw ApiError.badRequest(`One or more ${label} do not belong to this institution with role "${role}".`);
  }
};

/** Decision D4: A student can belong to only one active class per academic year. */
const assertStudentAcademicYearAvailable = async (
  institutionId,
  academicYear,
  studentIds,
  excludeClassId = null,
  session = null
) => {
  if (!studentIds || studentIds.length === 0) return;
  const filter = {
    institution: institutionId,
    academicYear,
    status: CLASS_STATUSES.ACTIVE,
    students: { $in: studentIds },
  };
  if (excludeClassId) filter._id = { $ne: excludeClassId };

  const conflict = await Class.findOne(filter).select("name academicYear students").session(session);
  if (conflict) {
    throw ApiError.conflict(
      `A student is already enrolled in active class "${conflict.name}" for ${conflict.academicYear}.`
    );
  }
};

export const createClass = async (institutionId, data) => {
  await assertInstitutionUsers(institutionId, data.teachers, ROLES.TEACHER, "teachers");
  await assertInstitutionUsers(institutionId, data.students, ROLES.STUDENT, "students");
  await assertStudentAcademicYearAvailable(institutionId, data.academicYear, data.students);

  try {
    return await Class.create({
      ...data,
      institution: institutionId,
      teachers: [...new Set(data.teachers.map(String))],
      students: [...new Set(data.students.map(String))],
    });
  } catch (err) {
    if (err.code === 11000) {
      throw ApiError.conflict(`Class "${data.name}" already exists for ${data.academicYear}.`);
    }
    throw err;
  }
};

export const listClasses = async (institutionId, user, query = {}) => {
  const filter = { institution: institutionId };
  if (query.status) filter.status = query.status;
  if (query.academicYear) filter.academicYear = query.academicYear;

  // Teachers can only see the classes they're assigned to.
  if (user.role === ROLES.TEACHER) {
    filter.teachers = user._id;
  }

  return Class.find(filter)
    .populate("teachers", "name email")
    .populate("students", "name email")
    .sort({ academicYear: -1, name: 1 });
};

export const getClassById = async (institutionId, classId, user) => {
  const filter = { _id: classId, institution: institutionId };
  if (user.role === ROLES.TEACHER) {
    filter.teachers = user._id;
  }
  const cls = await Class.findOne(filter)
    .populate("teachers", "name email")
    .populate("students", "name email");

  if (!cls) throw ApiError.notFound("Class not found");
  return cls;
};

export const updateClass = async (institutionId, classId, data) => {
  const cls = await Class.findOne({ _id: classId, institution: institutionId });
  if (!cls) throw ApiError.notFound("Class not found");

  if (data.teachers) {
    await assertInstitutionUsers(institutionId, data.teachers, ROLES.TEACHER, "teachers");
    cls.teachers = [...new Set(data.teachers.map(String))];
  }
  if (data.name !== undefined) cls.name = data.name;
  if (data.gradeOrYear !== undefined) cls.gradeOrYear = data.gradeOrYear;
  if (data.academicYear !== undefined) cls.academicYear = data.academicYear;
  const wasActive = cls.status === CLASS_STATUSES.ACTIVE;
  if (data.status === CLASS_STATUSES.ARCHIVED && cls.status !== CLASS_STATUSES.ARCHIVED) {
    cls.status = CLASS_STATUSES.ARCHIVED;
    cls.archivedAt = new Date();
  } else if (data.status === CLASS_STATUSES.ACTIVE) {
    cls.status = CLASS_STATUSES.ACTIVE;
    cls.archivedAt = null;
  }

  // D4: reactivating a class, or moving an active class to another academic
  // year, must not put any of its students in two active classes that year.
  if (cls.status === CLASS_STATUSES.ACTIVE && (!wasActive || cls.isModified("academicYear"))) {
    await assertStudentAcademicYearAvailable(institutionId, cls.academicYear, cls.students, cls._id);
  }

  try {
    await cls.save();
    return cls;
  } catch (err) {
    if (err.code === 11000) {
      throw ApiError.conflict(`Class "${cls.name}" already exists for ${cls.academicYear}.`);
    }
    throw err;
  }
};

export const archiveClass = async (institutionId, classId) => {
  const cls = await Class.findOneAndUpdate(
    { _id: classId, institution: institutionId },
    { status: CLASS_STATUSES.ARCHIVED, archivedAt: new Date() },
    { returnDocument: "after" }
  );
  if (!cls) throw ApiError.notFound("Class not found");
  return cls;
};

export const moveStudent = async (institutionId, sourceClassId, { studentId, targetClassId }) => {
  if (String(sourceClassId) === String(targetClassId)) {
    throw ApiError.badRequest("Target class must be different from source class.");
  }

  const [source, target] = await Promise.all([
    Class.findOne({ _id: sourceClassId, institution: institutionId }),
    Class.findOne({ _id: targetClassId, institution: institutionId }),
  ]);

  if (!source) throw ApiError.notFound("Source class not found");
  if (!target) throw ApiError.notFound("Target class not found");
  if (target.status !== CLASS_STATUSES.ACTIVE) {
    throw ApiError.conflict("Cannot move a student into an archived class.");
  }

  const inSource = source.students.some((id) => String(id) === String(studentId));
  if (!inSource) throw ApiError.notFound("Student is not in the source class.");

  // Enforce D4 on the target academic year (excluding the source class we're leaving).
  await assertStudentAcademicYearAvailable(
    institutionId,
    target.academicYear,
    [studentId],
    source._id
  );

  source.students = source.students.filter((id) => String(id) !== String(studentId));
  if (!target.students.some((id) => String(id) === String(studentId))) {
    target.students.push(studentId);
  }

  await Promise.all([source.save(), target.save()]);
  return { source, target };
};

// ---------------- CSV Import ----------------

const loadCsvValidationContext = async (institutionId, rows) => {
  const emails = rows.map((r) => r.email).filter(Boolean);
  const [existingUsers, classes] = await Promise.all([
    User.find({ email: { $in: emails } }).select("email"),
    Class.find({ institution: institutionId, status: CLASS_STATUSES.ACTIVE }),
  ]);

  const existingEmails = new Set(existingUsers.map((u) => u.email.toLowerCase()));
  // Class names are unique per academic year, so two active classes can share
  // a name. The CSV names a class only, so such a name is refused rather than
  // guessing the year (which could put a student in the wrong year's class).
  const classByName = new Map();
  const ambiguousClassNames = new Set();
  for (const c of classes) {
    const key = c.name.toLowerCase();
    if (classByName.has(key)) ambiguousClassNames.add(key);
    else classByName.set(key, c);
  }
  return { existingEmails, classByName, ambiguousClassNames };
};

export const previewCsvImport = async (institutionId, csvText) => {
  const parsed = parseCsvText(csvText);
  if (parsed.error) {
    throw ApiError.badRequest(parsed.error);
  }

  const { validRows, errors } = validateCsvRows({
    rows: parsed.rows,
    ...(await loadCsvValidationContext(institutionId, parsed.rows)),
  });

  return {
    totalRows: parsed.rows.length,
    validCount: validRows.length,
    errorCount: errors.length,
    errors,
    preview: validRows.map((r) => ({
      row: r.rowNumber,
      name: r.name,
      email: r.email,
      role: r.role,
      class: r.classDoc.name,
    })),
  };
};

export const commitCsvImport = async (institutionId, csvText) => {
  const parsed = parseCsvText(csvText);
  if (parsed.error) {
    throw ApiError.badRequest(parsed.error);
  }

  const { validRows, errors } = validateCsvRows({
    rows: parsed.rows,
    ...(await loadCsvValidationContext(institutionId, parsed.rows)),
  });

  // All-or-nothing: reject the entire batch if any row has an error.
  if (errors.length > 0) {
    throw ApiError.badRequest("CSV import rejected: fix all errors before importing.", { errors });
  }

  // Pre-hash temporary passwords before writing.
  const prepared = await Promise.all(
    validRows.map(async (row) => {
      const temporaryPassword = generateTempPassword();
      const hashedPassword = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);
      return { row, temporaryPassword, hashedPassword };
    })
  );

  // D4 needs no extra check here: every row creates a NEW account, each email
  // appears once, so each new student joins exactly one active class.
  //
  // All-or-nothing on the database too: every account and class change is saved
  // in one transaction (or undone on a standalone MongoDB). A failure part-way,
  // such as an email taken or a class archived meanwhile, leaves nothing behind.
  const createdUsers = await runAtomically(async (session, onUndo) => {
    const created = [];
    const classUpdates = new Map();

    for (const { row, temporaryPassword, hashedPassword } of prepared) {
      let userDoc;
      try {
        [userDoc] = await User.create(
          [
            {
              name: row.name,
              email: row.email,
              password: hashedPassword,
              role: row.role,
              institution: institutionId,
              mustChangePassword: true,
            },
          ],
          { session }
        );
      } catch (err) {
        if (err?.code === 11000) {
          throw ApiError.conflict(`Email "${row.email}" was registered while importing. Nothing was imported.`);
        }
        throw err;
      }
      onUndo(() => User.deleteOne({ _id: userDoc._id }));

      const cId = String(row.classDoc._id);
      if (!classUpdates.has(cId)) classUpdates.set(cId, { teachers: [], students: [] });
      if (row.role === ROLES.TEACHER) classUpdates.get(cId).teachers.push(userDoc._id);
      else classUpdates.get(cId).students.push(userDoc._id);

      created.push({
        id: userDoc._id,
        name: row.name,
        email: row.email,
        role: row.role,
        className: row.classDoc.name,
        temporaryPassword,
      });
    }

    // One at a time: operations in a transaction must not run in parallel.
    for (const [classId, members] of classUpdates) {
      const result = await Class.updateOne(
        { _id: classId, institution: institutionId, status: CLASS_STATUSES.ACTIVE },
        {
          $addToSet: {
            ...(members.teachers.length ? { teachers: { $each: members.teachers } } : {}),
            ...(members.students.length ? { students: { $each: members.students } } : {}),
          },
        },
        { session }
      );
      if (result.matchedCount !== 1) {
        throw ApiError.conflict("A class in this file was archived or removed while importing. Nothing was imported.");
      }
      onUndo(() =>
        Class.updateOne(
          { _id: classId },
          { $pull: { teachers: { $in: members.teachers }, students: { $in: members.students } } }
        )
      );
    }

    return created;
  });

  return {
    importedCount: createdUsers.length,
    users: createdUsers,
    csv: buildTempPasswordCsv(createdUsers),
  };
};

// ---------------- Join Codes & Requests ----------------

export const createJoinCode = async (institutionId, classId, createdBy, { expiresAt, maxUses }) => {
  const cls = await Class.findOne({ _id: classId, institution: institutionId });
  if (!cls) throw ApiError.notFound("Class not found");
  if (cls.status !== CLASS_STATUSES.ACTIVE) {
    throw ApiError.conflict("Cannot create a join code for an archived class.");
  }
  if (new Date(expiresAt) <= new Date()) {
    throw ApiError.badRequest("Expiry date must be in the future.");
  }

  let code = generateJoinCodeString();
  while (await JoinCode.exists({ code })) {
    code = generateJoinCodeString();
  }

  return JoinCode.create({
    code,
    class: cls._id,
    institution: institutionId,
    expiresAt,
    maxUses,
    createdBy,
  });
};

export const requestToJoinWithCode = async (user, rawCode) => {
  const code = rawCode.trim().toUpperCase();
  const joinCode = await JoinCode.findOne({ code, isActive: true });
  // A student who already belongs to another institution can't use this one's
  // codes (approval would move them between institutions). Answered like an
  // unknown code, so codes can't be used to probe other institutions.
  const otherInstitution = user.institution && String(user.institution) !== String(joinCode?.institution);
  if (!joinCode || otherInstitution) throw ApiError.notFound("Invalid or inactive join code.");

  if (joinCode.expiresAt <= new Date()) {
    throw ApiError.conflict("This join code has expired.");
  }
  if (joinCode.usedCount >= joinCode.maxUses) {
    throw ApiError.conflict("This join code has reached its maximum number of uses.");
  }

  const cls = await Class.findOne({
    _id: joinCode.class,
    institution: joinCode.institution,
    status: CLASS_STATUSES.ACTIVE,
  });
  if (!cls) throw ApiError.notFound("Class is no longer available.");

  if (cls.students.some((id) => String(id) === String(user._id))) {
    throw ApiError.conflict("You are already a member of this class.");
  }

  try {
    return await JoinRequest.create({
      joinCode: joinCode._id,
      class: cls._id,
      institution: joinCode.institution,
      user: user._id,
      status: JOIN_REQUEST_STATUSES.PENDING,
    });
  } catch (err) {
    if (err.code === 11000) {
      throw ApiError.conflict("You already have a pending request to join this class.");
    }
    throw err;
  }
};

export const listJoinRequests = async (institutionId, query = {}) => {
  const filter = { institution: institutionId };
  if (query.status) filter.status = query.status;

  return JoinRequest.find(filter)
    .populate("user", "name email role")
    .populate("class", "name gradeOrYear academicYear")
    .sort({ createdAt: -1 });
};

/** Why a join code can't be used right now (it was refused by the atomic update below). */
const joinCodeUnavailable = async (joinCodeId, now, session) => {
  const joinCode = await JoinCode.findById(joinCodeId).session(session);
  if (!joinCode || !joinCode.isActive) return ApiError.conflict("This join code is no longer active.");
  if (joinCode.expiresAt <= now) return ApiError.conflict("This join code has expired.");
  return ApiError.conflict("This join code has reached its maximum number of uses.");
};

/**
 * Approves a pending request. Every rule is checked at the moment of approval,
 * not only when the learner asked: the request is still pending, the class is
 * still active, D4 holds, and the join code is still active, NOT EXPIRED and
 * has a use left.
 *
 * Concurrency:
 *  - the request moves out of "pending" with one conditional update, so it
 *    can only be approved once;
 *  - a use of the join code is taken with one conditional update
 *    (active, unexpired, usedCount < maxUses), so concurrent approvals can
 *    never exceed maxUses;
 *  - everything runs in one transaction (or is undone on a standalone
 *    MongoDB), so a failure never leaves a half-approved request. In a
 *    transaction, two approvals touching the same learner or code conflict
 *    and are retried, so the D4 and usage checks see each other's result.
 */
export const approveJoinRequest = async (institutionId, requestId, reviewerId) => {
  // Clear answers before writing anything.
  const request = await JoinRequest.findOne({ _id: requestId, institution: institutionId });
  if (!request) throw ApiError.notFound("Join request not found");
  if (request.status !== JOIN_REQUEST_STATUSES.PENDING) {
    throw ApiError.conflict(`Join request is already ${request.status}.`);
  }

  return runAtomically(async (session, onUndo) => {
    const now = new Date();

    // 1. Claim the request: only one approval can move it out of "pending".
    const approved = await JoinRequest.findOneAndUpdate(
      { _id: request._id, institution: institutionId, status: JOIN_REQUEST_STATUSES.PENDING },
      { $set: { status: JOIN_REQUEST_STATUSES.APPROVED, reviewedBy: reviewerId, reviewedAt: now } },
      { session, returnDocument: "after" }
    );
    if (!approved) throw ApiError.conflict("This join request has already been reviewed.");
    onUndo(() =>
      JoinRequest.updateOne(
        { _id: approved._id, status: JOIN_REQUEST_STATUSES.APPROVED, reviewedAt: now },
        { $set: { status: JOIN_REQUEST_STATUSES.PENDING, reviewedBy: null, reviewedAt: null } }
      )
    );

    // 2. The class must still be active, and D4 must hold.
    const cls = await Class.findOne({
      _id: approved.class,
      institution: institutionId,
      status: CLASS_STATUSES.ACTIVE,
    }).session(session);
    if (!cls) throw ApiError.conflict("Target class is no longer active.");
    await assertStudentAcademicYearAvailable(institutionId, cls.academicYear, [approved.user], cls._id, session);

    // 3. Use one place on the join code, only if it is active, unexpired and has a use left.
    const joinCode = await JoinCode.findOneAndUpdate(
      {
        _id: approved.joinCode,
        institution: institutionId,
        isActive: true,
        expiresAt: { $gt: now },
        $expr: { $lt: ["$usedCount", "$maxUses"] },
      },
      { $inc: { usedCount: 1 } },
      { session, returnDocument: "after" }
    );
    if (!joinCode) throw await joinCodeUnavailable(approved.joinCode, now, session);
    onUndo(() => JoinCode.updateOne({ _id: joinCode._id, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }));

    // 4. The learner joins this institution (public learners). An account that
    //    changed meanwhile, or belongs to another institution, is refused.
    const learner = await User.findOneAndUpdate(
      {
        _id: approved.user,
        role: ROLES.STUDENT,
        isActive: true,
        anonymisedAt: null,
        $or: [{ institution: null }, { institution: institutionId }],
      },
      { $set: { institution: institutionId } },
      { session, returnDocument: "before" }
    );
    if (!learner) throw ApiError.conflict("This learner can no longer join this class.");
    if (learner.institution == null) {
      onUndo(() => User.updateOne({ _id: learner._id, institution: institutionId }, { $set: { institution: null } }));
    }

    // 5. Add them to the class, if it is still active.
    // Existing progress, quiz attempts, and simulation runs stay completely untouched.
    const added = await Class.updateOne(
      { _id: cls._id, status: CLASS_STATUSES.ACTIVE },
      { $addToSet: { students: approved.user } },
      { session }
    );
    if (added.matchedCount !== 1) throw ApiError.conflict("Target class is no longer active.");

    return approved;
  });
};
