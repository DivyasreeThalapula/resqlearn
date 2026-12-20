import crypto from "node:crypto";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import ApiError from "../../utils/ApiError.js";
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
  excludeClassId = null
) => {
  if (!studentIds || studentIds.length === 0) return;
  const filter = {
    institution: institutionId,
    academicYear,
    status: CLASS_STATUSES.ACTIVE,
    students: { $in: studentIds },
  };
  if (excludeClassId) filter._id = { $ne: excludeClassId };

  const conflict = await Class.findOne(filter).select("name academicYear students");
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
  if (data.status === CLASS_STATUSES.ARCHIVED && cls.status !== CLASS_STATUSES.ARCHIVED) {
    cls.status = CLASS_STATUSES.ARCHIVED;
    cls.archivedAt = new Date();
  } else if (data.status === CLASS_STATUSES.ACTIVE) {
    cls.status = CLASS_STATUSES.ACTIVE;
    cls.archivedAt = null;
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
  const classByName = new Map(classes.map((c) => [c.name.toLowerCase(), c]));
  return { existingEmails, classByName };
};

export const previewCsvImport = async (institutionId, csvText) => {
  const parsed = parseCsvText(csvText);
  if (parsed.error) {
    throw ApiError.badRequest(parsed.error);
  }

  const { existingEmails, classByName } = await loadCsvValidationContext(institutionId, parsed.rows);
  const { validRows, errors } = validateCsvRows({
    rows: parsed.rows,
    existingEmails,
    classByName,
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

  const { existingEmails, classByName } = await loadCsvValidationContext(institutionId, parsed.rows);
  const { validRows, errors } = validateCsvRows({
    rows: parsed.rows,
    existingEmails,
    classByName,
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

  // Use a session when supported (replica set / Atlas); fall back cleanly on standalone test DB.
  const createdUsers = [];
  const classUpdates = new Map();

  for (const { row, temporaryPassword, hashedPassword } of prepared) {
    const userDoc = await User.create({
      name: row.name,
      email: row.email,
      password: hashedPassword,
      role: row.role,
      institution: institutionId,
      mustChangePassword: true,
    });

    const cId = String(row.classDoc._id);
    if (!classUpdates.has(cId)) classUpdates.set(cId, { teachers: [], students: [] });
    if (row.role === ROLES.TEACHER) classUpdates.get(cId).teachers.push(userDoc._id);
    else classUpdates.get(cId).students.push(userDoc._id);

    createdUsers.push({
      id: userDoc._id,
      name: row.name,
      email: row.email,
      role: row.role,
      className: row.classDoc.name,
      temporaryPassword,
    });
  }

  await Promise.all(
    [...classUpdates.entries()].map(([classId, members]) =>
      Class.findByIdAndUpdate(classId, {
        $addToSet: {
          ...(members.teachers.length ? { teachers: { $each: members.teachers } } : {}),
          ...(members.students.length ? { students: { $each: members.students } } : {}),
        },
      })
    )
  );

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
  if (!joinCode) throw ApiError.notFound("Invalid or inactive join code.");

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

export const approveJoinRequest = async (institutionId, requestId, reviewerId) => {
  const request = await JoinRequest.findOne({ _id: requestId, institution: institutionId });
  if (!request) throw ApiError.notFound("Join request not found");
  if (request.status !== JOIN_REQUEST_STATUSES.PENDING) {
    throw ApiError.conflict(`Join request is already ${request.status}.`);
  }

  const [joinCode, cls] = await Promise.all([
    JoinCode.findById(request.joinCode),
    Class.findOne({ _id: request.class, institution: institutionId }),
  ]);
  if (!cls || cls.status !== CLASS_STATUSES.ACTIVE) {
    throw ApiError.conflict("Target class is no longer active.");
  }
  if (!joinCode || !joinCode.isActive || joinCode.usedCount >= joinCode.maxUses) {
    throw ApiError.conflict("Join code is no longer valid or has reached its usage limit.");
  }

  // Enforce D4 (one active class per academic year per student).
  await assertStudentAcademicYearAvailable(institutionId, cls.academicYear, [request.user], cls._id);

  // Add learner to class and attach institution if not set.
  // Existing progress, quiz attempts, and simulation runs stay completely untouched!
  await Promise.all([
    Class.findByIdAndUpdate(cls._id, { $addToSet: { students: request.user } }),
    User.findByIdAndUpdate(request.user, { institution: institutionId }),
    JoinCode.findByIdAndUpdate(joinCode._id, { $inc: { usedCount: 1 } }),
  ]);

  request.status = JOIN_REQUEST_STATUSES.APPROVED;
  request.reviewedBy = reviewerId;
  request.reviewedAt = new Date();
  await request.save();

  return request;
};
