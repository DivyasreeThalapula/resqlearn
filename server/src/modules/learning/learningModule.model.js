import mongoose from "mongoose";
import { DEFAULT_LANGUAGE, LANGUAGE_CODES } from "../../config/languages.js";
import { isSafeImageUrl } from "../../utils/mediaUrls.js";
import { governanceFields } from "../review/governance.schema.js";
import { CATEGORIES, DIFFICULTIES, LIMITS, MODULE_STATUSES, SCOPES, titleKey } from "./learning.constants.js";

const { ObjectId } = mongoose.Schema.Types;

/**
 * A learning module about one kind of disaster.
 *
 * Ownership:
 *   scope "global"       → institution must be null; managed by super admins; seen by everyone.
 *   scope "institution"  → institution is required; managed by that institution's admins
 *                          (and super admins); seen only by that institution's users.
 */
const learningModuleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: LIMITS.titleMin, maxlength: LIMITS.titleMax },
    // Lower-cased title, used to stop two modules with the same title in one collection.
    titleKey: { type: String, required: true },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: LIMITS.moduleDescriptionMin,
      maxlength: LIMITS.moduleDescriptionMax,
    },
    category: { type: String, enum: CATEGORIES, required: true },
    difficulty: { type: String, enum: DIFFICULTIES, required: true },
    estimatedDuration: { type: Number, required: true, min: 1, max: LIMITS.moduleDurationMax }, // minutes
    thumbnailUrl: {
      type: String,
      default: null,
      validate: { validator: (v) => v == null || isSafeImageUrl(v), message: "Thumbnail must be a safe https image URL" },
    },
    learningObjectives: {
      type: [{ type: String, trim: true, minlength: LIMITS.objectiveMin, maxlength: LIMITS.objectiveMax }],
      default: [],
      validate: { validator: (v) => v.length <= LIMITS.objectivesMax, message: "Too many learning objectives" },
    },
    // The language the content is written in (issue #15). Content from before
    // languages existed has no value and counts as English (config/languages.js).
    language: { type: String, enum: LANGUAGE_CODES, default: DEFAULT_LANGUAGE },
    scope: { type: String, enum: Object.values(SCOPES), required: true },
    institution: { type: ObjectId, ref: "Institution", default: null },
    status: { type: String, enum: Object.values(MODULE_STATUSES), default: MODULE_STATUSES.DRAFT },
    publishedAt: { type: Date, default: null },
    createdBy: { type: ObjectId, ref: "User", required: true },
    updatedBy: { type: ObjectId, ref: "User", required: true },
    ...governanceFields(),
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.__v;
        delete ret.titleKey;
        return ret;
      },
    },
  }
);

learningModuleSchema.pre("validate", function enforceOwnership() {
  if (this.title) this.titleKey = titleKey(this.title);
  if (!Number.isInteger(this.estimatedDuration)) {
    this.invalidate("estimatedDuration", "Estimated duration must be a whole number of minutes");
  }
  if (this.scope === SCOPES.GLOBAL && this.institution != null) {
    this.invalidate("institution", "Global modules cannot belong to an institution");
  }
  if (this.scope === SCOPES.INSTITUTION && this.institution == null) {
    this.invalidate("institution", "Institution modules must belong to an institution");
  }
});

// Catalogue filtering by language.
learningModuleSchema.index({ language: 1, status: 1 });

// One title per collection: unique among global modules (institution = null)
// and unique within each institution.
learningModuleSchema.index({ institution: 1, titleKey: 1 }, { unique: true });
learningModuleSchema.index({ status: 1, scope: 1, category: 1 });
learningModuleSchema.index({ institution: 1, status: 1 });
learningModuleSchema.index({ starterKey: 1 }, { unique: true, partialFilterExpression: { starterKey: { $type: "string" } } });

const LearningModule =
  mongoose.models.LearningModule ?? mongoose.model("LearningModule", learningModuleSchema);

export default LearningModule;
