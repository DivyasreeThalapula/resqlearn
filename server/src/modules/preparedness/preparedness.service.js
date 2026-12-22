import ApiError from "../../utils/ApiError.js";
import { paginate } from "../../utils/pagination.js";
import { ROLES } from "../users/user.roles.js";
import ChecklistAssessment from "./checklistAssessment.model.js";
import ChecklistTemplate from "./checklistTemplate.model.js";
import Drill from "./drill.model.js";
import EmergencyInfo from "./emergencyInfo.model.js";

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

const resolveInstitutionId = (user, explicitId) => {
  if (user.role === ROLES.SUPER_ADMIN) {
    const id = explicitId ?? user.institution;
    if (!id) throw ApiError.badRequest("institutionId is required");
    return id;
  }
  if (!user.institution) throw ApiError.forbidden("No institution assigned to your account");
  return user.institution;
};

const assertSameInstitution = (user, institutionId) => {
  if (user.role === ROLES.SUPER_ADMIN) return;
  if (!user.institution || String(user.institution) !== String(institutionId)) {
    throw ApiError.notFound("Record not found");
  }
};

// ---- Drills ----
export const createDrill = async (user, payload) => {
  const institution = resolveInstitutionId(user, payload.institutionId);
  return Drill.create({
    institution,
    type: payload.type,
    title: payload.title,
    scheduledDate: payload.scheduledDate,
    classes: payload.classes,
    createdBy: user._id,
  });
};

export const listDrills = async (user, { page, limit, institutionId }) => {
  const institution = resolveInstitutionId(user, institutionId);
  const filter = { institution };
  return paginate(Drill, filter, { page, limit, sort: { scheduledDate: -1 } });
};

export const recordDrillResult = async (user, drillId, payload) => {
  const drill = await Drill.findById(drillId);
  if (!drill) throw ApiError.notFound("Drill not found");
  assertSameInstitution(user, drill.institution);

  drill.status = "completed";
  drill.evacuationTimeSeconds = payload.evacuationTimeSeconds;
  drill.headcount = payload.headcount;
  drill.problemsFound = payload.problemsFound;
  drill.followUpActions = payload.followUpActions;
  drill.completedAt = new Date();
  await drill.save();
  return drill;
};

export const updateFollowUpStatus = async (user, drillId, actionId, status) => {
  const drill = await Drill.findById(drillId);
  if (!drill) throw ApiError.notFound("Drill not found");
  assertSameInstitution(user, drill.institution);

  const action = drill.followUpActions.id(actionId);
  if (!action) throw ApiError.notFound("Follow-up action not found");
  action.status = status;
  action.completedAt = status === "done" ? new Date() : null;
  await drill.save();
  return drill;
};

export const addClassNote = async (user, drillId, { classId, note }) => {
  const drill = await Drill.findById(drillId);
  if (!drill) throw ApiError.notFound("Drill not found");
  assertSameInstitution(user, drill.institution);

  const participates = drill.classes.some((c) => String(c) === String(classId));
  if (!participates) throw ApiError.badRequest("That class is not part of this drill");

  drill.classNotes.push({ classId, teacher: user._id, note, createdAt: new Date() });
  await drill.save();
  return drill;
};

export const getOpenFollowUps = async (user, institutionId) => {
  const institution = resolveInstitutionId(user, institutionId);
  const drills = await Drill.find({
    institution,
    "followUpActions.status": { $ne: "done" },
  })
    .select("title type scheduledDate followUpActions")
    .lean();

  const items = [];
  for (const d of drills) {
    for (const a of d.followUpActions ?? []) {
      if (a.status !== "done") {
        items.push({
          drillId: d._id,
          drillTitle: d.title,
          drillType: d.type,
          actionId: a._id,
          title: a.title,
          owner: a.owner,
          dueDate: a.dueDate,
          status: a.status,
        });
      }
    }
  }
  items.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  return items;
};

// ---- Safety Checklist ----
export const getActiveTemplate = async () =>
  ChecklistTemplate.findOne({ isActive: true }).sort({ version: -1 }).lean();

export const upsertTemplate = async (user, payload) => {
  const latest = await ChecklistTemplate.findOne().sort({ version: -1 }).lean();
  const nextVersion = (latest?.version ?? 0) + 1;
  await ChecklistTemplate.updateMany({ isActive: true }, { $set: { isActive: false } });
  return ChecklistTemplate.create({
    version: nextVersion,
    title: payload.title,
    isActive: true,
    items: payload.items,
    updatedBy: user._id,
  });
};

export const createAssessment = async (user, payload) => {
  const institution = resolveInstitutionId(user, payload.institutionId);
  const template = await getActiveTemplate();
  if (!template) throw ApiError.conflict("No active safety checklist template exists yet");

  return ChecklistAssessment.create({
    institution,
    templateVersion: template.version,
    assessmentDate: payload.assessmentDate,
    label: payload.label,
    items: template.items.map((item) => ({ itemKey: item.key, status: "not_started", notes: "", owner: "" })),
    createdBy: user._id,
  });
};

export const listAssessments = async (user, institutionId) => {
  const institution = resolveInstitutionId(user, institutionId);
  const assessments = await ChecklistAssessment.find({ institution }).sort({ assessmentDate: -1 }).lean();
  return assessments.map((a) => {
    const total = a.items.length || 1;
    const done = a.items.filter((i) => i.status === "done").length;
    const inProgress = a.items.filter((i) => i.status === "in_progress").length;
    return {
      ...a,
      progress: { total: a.items.length, done, inProgress, notStarted: a.items.length - done - inProgress, percentage: Math.round((done / total) * 100) },
    };
  });
};

export const updateAssessmentItem = async (user, assessmentId, { itemKey, status, notes, owner }) => {
  const assessment = await ChecklistAssessment.findById(assessmentId);
  if (!assessment) throw ApiError.notFound("Assessment not found");
  assertSameInstitution(user, assessment.institution);

  const item = assessment.items.find((i) => i.itemKey === itemKey);
  if (!item) throw ApiError.badRequest("Checklist item not found in this assessment");
  item.status = status;
  item.notes = notes;
  item.owner = owner;
  item.updatedAt = new Date();
  await assessment.save();
  return assessment;
};

// ---- Emergency Information ----
export const getEmergencyInfo = async (user, institutionId) => {
  const institution = resolveInstitutionId(user, institutionId);
  const info = await EmergencyInfo.findOne({ institution }).lean();
  const lastReviewedAt = info?.lastReviewedAt ?? null;
  const reviewOverdue = !lastReviewedAt || Date.now() - new Date(lastReviewedAt).getTime() > ONE_YEAR_MS;
  return {
    institution,
    contacts: info?.contacts ?? [],
    assemblyPoints: info?.assemblyPoints ?? [],
    evacuationMapUrl: info?.evacuationMapUrl ?? "",
    evacuationMapAlt: info?.evacuationMapAlt ?? "Evacuation map",
    lastReviewedAt,
    reviewOverdue,
  };
};

export const updateEmergencyInfo = async (user, payload) => {
  const institution = resolveInstitutionId(user, payload.institutionId);
  const update = {
    contacts: payload.contacts,
    assemblyPoints: payload.assemblyPoints,
    evacuationMapUrl: payload.evacuationMapUrl ?? "",
    evacuationMapAlt: payload.evacuationMapAlt ?? "Evacuation map",
    updatedBy: user._id,
    ...(payload.markReviewed ? { lastReviewedAt: new Date() } : {}),
  };
  return EmergencyInfo.findOneAndUpdate(
    { institution },
    { $set: update },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );
};
