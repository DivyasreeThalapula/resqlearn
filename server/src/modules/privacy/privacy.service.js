import { randomBytes } from "node:crypto";
import ApiError from "../../utils/ApiError.js";
import { hashPassword } from "../../utils/password.js";
import Institution from "../institutions/institution.model.js";
import LearningModule from "../learning/learningModule.model.js";
import LearningProgress from "../progress/progress.model.js";
import Quiz from "../quizzes/quiz.model.js";
import QuizAttempt from "../quizzes/quizAttempt.model.js";
import { ATTEMPT_STATUSES } from "../quizzes/quiz.constants.js";
import { RUN_STATUSES } from "../simulations/simulation.constants.js";
import Simulation from "../simulations/simulation.model.js";
import SimulationRun from "../simulations/simulationRun.model.js";
import EmailToken from "../auth/emailToken.model.js";
import User from "../users/user.model.js";
import { ROLES } from "../users/user.roles.js";
import ConsentRecord from "./consentRecord.model.js";
import {
  AGE_GROUPS,
  ANONYMISED_NAME,
  anonymisedEmail,
  CONSENT_ACTIONS,
  CONSENT_METHODS,
  CONSENT_TYPES,
  GUARDIAN_CONSENT_STATUSES,
  PRIVACY_NOTICE_STATUS,
  PRIVACY_NOTICE_VERSION,
} from "./privacy.constants.js";
import { hasAcceptedCurrentNotice } from "./privacy.rules.js";

export const PRIVACY_NOTICE_CHANGED = "PRIVACY_NOTICE_CHANGED";

/** Throws 409 unless `version` is the current notice (the page shown may be out of date). */
export const assertCurrentNoticeVersion = (version) => {
  if (version !== PRIVACY_NOTICE_VERSION) {
    throw new ApiError(
      409,
      "The privacy notice has been updated. Please reload the page and read the current version.",
      undefined,
      PRIVACY_NOTICE_CHANGED
    );
  }
};

export const currentNotice = () => ({ version: PRIVACY_NOTICE_VERSION, status: PRIVACY_NOTICE_STATUS });

const methodFor = (actor) => (actor.role === ROLES.SUPER_ADMIN ? CONSENT_METHODS.PLATFORM : CONSENT_METHODS.INSTITUTION);

/** Adds one acceptance of the current notice to the user's history. */
export const recordNoticeAcceptance = (user, method, acceptedAt = new Date()) =>
  ConsentRecord.create({
    user: user._id,
    institution: user.institution ?? null,
    type: CONSENT_TYPES.PRIVACY_NOTICE,
    noticeVersion: PRIVACY_NOTICE_VERSION,
    method,
    recordedBy: user._id,
    createdAt: acceptedAt,
  });

/** A signed-in user accepts the current notice. Accepting it again changes nothing. */
export const acceptNotice = async (user, version) => {
  assertCurrentNoticeVersion(version);
  if (hasAcceptedCurrentNotice(user)) return user;

  const acceptedAt = new Date();
  await recordNoticeAcceptance(user, CONSENT_METHODS.IN_APP, acceptedAt);
  user.set({ privacyNoticeVersion: PRIVACY_NOTICE_VERSION, privacyNoticeAcceptedAt: acceptedAt });
  return user.save();
};

/**
 * An admin records a student's age group and, for a student who may be under
 * 18, whether a parent or guardian has given consent. Each change of consent
 * adds a ConsentRecord, so the history can be shown later.
 */
export const setStudentConsent = async (student, actor, { ageGroup, guardianConsent, reference = null }) => {
  const now = new Date();
  const current = student.guardianConsent?.status ?? GUARDIAN_CONSENT_STATUSES.NOT_RECORDED;
  let next = current;

  if (ageGroup !== AGE_GROUPS.ADULT) {
    if (guardianConsent && current !== GUARDIAN_CONSENT_STATUSES.GIVEN) next = GUARDIAN_CONSENT_STATUSES.GIVEN;
    if (!guardianConsent && current === GUARDIAN_CONSENT_STATUSES.GIVEN) next = GUARDIAN_CONSENT_STATUSES.WITHDRAWN;
  }

  if (next !== current) {
    await ConsentRecord.create({
      user: student._id,
      institution: student.institution ?? null,
      type: CONSENT_TYPES.GUARDIAN_CONSENT,
      action: next === GUARDIAN_CONSENT_STATUSES.GIVEN ? CONSENT_ACTIONS.GIVEN : CONSENT_ACTIONS.WITHDRAWN,
      noticeVersion: PRIVACY_NOTICE_VERSION,
      method: methodFor(actor),
      recordedBy: actor._id,
      reference: next === GUARDIAN_CONSENT_STATUSES.GIVEN ? reference : null,
    });
  }

  student.set({
    ageGroup,
    guardianConsent: { status: next, updatedAt: next !== current ? now : (student.guardianConsent?.updatedAt ?? null) },
  });
  return student.save();
};

const isoOrNull = (date) => (date ? new Date(date).toISOString() : null);

const titlesById = async (Model, ids) => {
  const docs = await Model.find({ _id: { $in: ids } }).select("title").lean();
  return Object.fromEntries(docs.map((doc) => [String(doc._id), doc.title]));
};

/**
 * Everything ResQLearn stores about one person, as plain JSON: account,
 * privacy choices and consent history, learning progress, quiz attempts and
 * simulation runs. Never includes the password hash, session counters, quiz
 * answer keys or simulation choice ratings.
 */
export const exportUserData = async (user) => {
  const [institution, consents, progress, attempts, runs] = await Promise.all([
    user.institution ? Institution.findById(user.institution).select("name").lean() : null,
    ConsentRecord.find({ user: user._id }).sort({ createdAt: 1 }).lean(),
    LearningProgress.find({ user: user._id }).sort({ startedAt: 1 }).lean(),
    QuizAttempt.find({ user: user._id }).sort({ startedAt: 1 }).lean(),
    SimulationRun.find({ user: user._id }).sort({ startedAt: 1 }).lean(),
  ]);
  const [moduleTitles, quizTitles, simulationTitles] = await Promise.all([
    titlesById(LearningModule, progress.map((p) => p.module)),
    titlesById(Quiz, attempts.map((a) => a.quiz)),
    titlesById(Simulation, runs.map((r) => r.simulation)),
  ]);

  return {
    format: "resqlearn-personal-data-export",
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    account: {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      institution: institution ? { id: String(institution._id), name: institution.name } : null,
      isActive: user.isActive,
      mustChangePassword: Boolean(user.mustChangePassword),
      createdAt: isoOrNull(user.createdAt),
      updatedAt: isoOrNull(user.updatedAt),
      deactivatedAt: isoOrNull(user.deactivatedAt),
      emailVerifiedAt: isoOrNull(user.emailVerifiedAt),
      // Whether two-step sign-in is on; never the secret or recovery codes.
      twoStepVerification: Boolean(user.mfa?.enabled),
      preferences: {
        language: user.preferences?.language ?? "en",
        dataSaver: Boolean(user.preferences?.dataSaver),
      },
    },
    privacy: {
      noticeVersion: user.privacyNoticeVersion ?? null,
      noticeAcceptedAt: isoOrNull(user.privacyNoticeAcceptedAt),
      ageGroup: user.ageGroup ?? AGE_GROUPS.UNKNOWN,
      guardianConsent: {
        status: user.guardianConsent?.status ?? GUARDIAN_CONSENT_STATUSES.NOT_RECORDED,
        updatedAt: isoOrNull(user.guardianConsent?.updatedAt),
      },
    },
    consentRecords: consents.map((record) => ({
      type: record.type,
      action: record.action,
      noticeVersion: record.noticeVersion,
      method: record.method,
      recordedBySelf: String(record.recordedBy) === String(user._id),
      reference: record.reference ?? null,
      recordedAt: isoOrNull(record.createdAt),
    })),
    learningProgress: progress.map((p) => ({
      module: { id: String(p.module), title: moduleTitles[String(p.module)] ?? null },
      completionPercentage: p.completionPercentage,
      completedLessons: p.completedLessons?.length ?? 0,
      startedAt: isoOrNull(p.startedAt),
      lastAccessedAt: isoOrNull(p.lastAccessedAt),
      completedAt: isoOrNull(p.completedAt),
    })),
    quizAttempts: attempts.map((a) => {
      const chosen = a.answers instanceof Map ? Object.fromEntries(a.answers) : (a.answers ?? {});
      return {
        quiz: { id: String(a.quiz), title: quizTitles[String(a.quiz)] ?? null },
        attemptNumber: a.attemptNumber,
        status: a.status,
        startedAt: isoOrNull(a.startedAt),
        submittedAt: isoOrNull(a.submittedAt),
        scoreObtained: a.scoreObtained,
        totalMarks: a.totalMarks,
        percentage: a.percentage,
        passed: a.passed,
        // The learner's own answers, as text. Which option was correct is not included.
        questions: (a.questions ?? []).map((q) => ({
          question: q.text,
          options: (q.options ?? []).map((o) => o.text),
        })),
        answers: (a.questions ?? []).map((q) => {
          const optionId = chosen[String(q.question)];
          const option = optionId
            ? q.options.find((o) => String(o._id) === String(optionId))
            : null;

          return {
            question: q.text,
            answer: option?.text ?? null,
          };
        }),
      };
    }),
    simulationRuns: runs.map((r) => {
      const sceneByKey = new Map((r.scenes ?? []).map((scene) => [scene.key, scene]));
      const finished = r.status === RUN_STATUSES.COMPLETED;
      return {
        simulation: { id: String(r.simulation), title: simulationTitles[String(r.simulation)] ?? null },
        runNumber: r.runNumber,
        status: r.status,
        startedAt: isoOrNull(r.startedAt),
        completedAt: isoOrNull(r.completedAt),
        // Like the learner's own view: points and outcome only once the run is finished.
        outcome: finished ? (r.outcome ?? null) : null,
        pointsEarned: finished ? r.pointsEarned : null,
        maxPoints: r.maxPoints,
        // The learner's own decisions, as text. How each choice was rated is not included.
        steps: (r.steps ?? []).map((step) => {
          const scene = sceneByKey.get(step.scene);
          const choice = scene?.choices?.find((c) => String(c._id) === String(step.choice));
          return { scene: scene?.title ?? null, choice: choice?.text ?? null, at: isoOrNull(step.at) };
        }),
      };
    }),
  };
};

/** File name for a download, without the person's name in it. */
export const exportFileName = (user) => `resqlearn-data-${user._id}.json`;

/**
 * Removes a person's personal data while keeping their anonymised results in
 * statistics:
 * - name and email are replaced, the password becomes unusable, every session
 *   ends, and the account can never be reactivated;
 * - unfinished quiz attempts and simulation runs are deleted; finished ones
 *   and learning progress stay, now linked to "Deleted user";
 * - consent records stay as evidence (IDs, versions and dates only).
 * Irreversible.
 */
export const anonymiseUser = async (user, now = new Date()) => {
  if (user.anonymisedAt) throw ApiError.conflict("This account's personal data has already been deleted");
  if (user.role === ROLES.SUPER_ADMIN) throw ApiError.forbidden("Super admin accounts can't be deleted here");

  await Promise.all([
    QuizAttempt.deleteMany({ user: user._id, status: ATTEMPT_STATUSES.IN_PROGRESS }),
    SimulationRun.deleteMany({ user: user._id, status: RUN_STATUSES.IN_PROGRESS }),
    // Unused email links (verification, password reset) go too.
    EmailToken.deleteMany({ user: user._id }),
  ]);

  user.set({
    name: ANONYMISED_NAME,
    email: anonymisedEmail(user._id),
    password: await hashPassword(randomBytes(32).toString("base64url")),
    isActive: false,
    deactivatedAt: user.deactivatedAt ?? now,
    anonymisedAt: now,
    mustChangePassword: false,
    tokenVersion: (user.tokenVersion ?? 0) + 1,
    emailVerifiedAt: null,
    emailVerificationRequired: false,
    // Two-step sign-in secrets and recovery-code hashes are removed.
    mfa: { enabled: false, enabledAt: null, secret: null, pendingSecret: null, pendingCreatedAt: null, lastUsedStep: -1, recoveryCodes: [] },
  });
  return user.save();
};

/**
 * Deactivated accounts whose retention period has passed, and deactivated
 * accounts with no deactivation date (deactivated before dates were kept).
 * Super admins are never included.
 */
export const findRetentionCandidates = async ({ retentionDays, now = new Date() }) => {
  const cutoff = new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
  const base = { isActive: false, anonymisedAt: null, role: { $ne: ROLES.SUPER_ADMIN } };
  const [due, undated] = await Promise.all([
    User.find({ ...base, deactivatedAt: { $ne: null, $lte: cutoff } }),
    User.find({ ...base, deactivatedAt: null }),
  ]);
  return { cutoff, due, undated };
};
