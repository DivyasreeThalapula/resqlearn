import mongoose from "mongoose";
import { SCOPES, titleKey } from "../learning/learning.constants.js";
import { governanceFields } from "../review/governance.schema.js";
import {
  SAFETY_RATINGS,
  SCENE_KEY_PATTERN,
  SCENE_TYPES,
  SIMULATION_DEFAULTS,
  SIMULATION_LIMITS as L,
  SIMULATION_STATUSES,
} from "./simulation.constants.js";

const { ObjectId } = mongoose.Schema.Types;

const wholeNumber = { validator: Number.isInteger, message: "{PATH} must be a whole number" };

/** One option in a decision scene. Its `_id` is the choice ID learners send. */
const choiceSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, minlength: L.choiceTextMin, maxlength: L.choiceTextMax },
  nextScene: { type: String, required: true, match: SCENE_KEY_PATTERN }, // key of a scene in the same simulation
  feedback: { type: String, required: true, trim: true, minlength: L.feedbackMin, maxlength: L.feedbackMax },
  safetyRating: { type: String, required: true, enum: SAFETY_RATINGS },
  points: { type: Number, required: true, min: 0, max: L.pointsMax, validate: wholeNumber },
});

/**
 * A scene is either a decision (2–4 choices, checked when publishing) or an
 * ending (an outcome and a debrief, no choices). Also used for the frozen copy
 * inside a run (see simulationRun.model.js).
 */
export const sceneSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, match: SCENE_KEY_PATTERN },
    type: { type: String, required: true, enum: Object.values(SCENE_TYPES) },
    title: { type: String, required: true, trim: true, minlength: L.sceneTitleMin, maxlength: L.sceneTitleMax },
    text: { type: String, required: true, trim: true, minlength: L.sceneTextMin, maxlength: L.sceneTextMax },
    choices: { type: [choiceSchema], default: [], validate: { validator: (list) => list.length <= L.choicesMax, message: `A scene can have at most ${L.choicesMax} choices` } },
    // Endings only. `undefined` (not null) when unused, so the enum check never sees null.
    outcome: { type: String, enum: SAFETY_RATINGS, default: undefined },
    debrief: { type: String, trim: true, minlength: L.debriefMin, maxlength: L.debriefMax, default: undefined },
  },
  { _id: false }
);

sceneSchema.pre("validate", function checkScene() {
  if (this.type === SCENE_TYPES.ENDING) {
    if (!this.outcome) this.invalidate("outcome", "An ending needs an outcome");
    if (!this.debrief) this.invalidate("debrief", "An ending needs a debrief");
    if (this.choices?.length) this.invalidate("choices", "An ending can't have choices");
  } else if (this.outcome != null || this.debrief != null) {
    this.invalidate("outcome", "Only endings have an outcome and a debrief");
  }
});

/**
 * A branching emergency scenario attached to a learning module. Like a quiz,
 * it has the same owner as its module: `scope` and `institution` are copied
 * from the module by the server, never taken from the request.
 */
const simulationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: L.titleMin, maxlength: L.titleMax },
    titleKey: { type: String, required: true },
    description: { type: String, trim: true, maxlength: L.descriptionMax, default: null },
    learningModule: { type: ObjectId, ref: "LearningModule", required: true },
    scope: { type: String, enum: Object.values(SCOPES), required: true },
    institution: { type: ObjectId, ref: "Institution", default: null },
    status: { type: String, enum: Object.values(SIMULATION_STATUSES), default: SIMULATION_STATUSES.DRAFT },
    publishedAt: { type: Date, default: null },
    maxRuns: { type: Number, min: 1, max: L.maxRunsMax, default: SIMULATION_DEFAULTS.maxRuns },
    startScene: { type: String, match: SCENE_KEY_PATTERN, default: undefined }, // key of the first scene
    scenes: { type: [sceneSchema], default: [], validate: { validator: (list) => list.length <= L.scenesMax, message: `A simulation can have at most ${L.scenesMax} scenes` } },
    sceneCount: { type: Number, min: 0, default: 0 }, // kept in step with `scenes` by the server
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

simulationSchema.pre("validate", function checkSimulation() {
  if (this.title) this.titleKey = titleKey(this.title);
  if (this.scope === SCOPES.GLOBAL && this.institution != null) {
    this.invalidate("institution", "Global simulations cannot belong to an institution");
  }
  if (this.scope === SCOPES.INSTITUTION && this.institution == null) {
    this.invalidate("institution", "Institution simulations must belong to an institution");
  }
  for (const field of ["maxRuns", "sceneCount"]) {
    if (!Number.isInteger(this[field])) this.invalidate(field, `${field} must be a whole number`);
  }
  const keys = this.scenes.map((scene) => scene.key);
  if (new Set(keys).size !== keys.length) this.invalidate("scenes", "Scene keys must all be different");
});

// No two simulations with the same title in one module.
simulationSchema.index({ learningModule: 1, titleKey: 1 }, { unique: true });
simulationSchema.index({ status: 1, scope: 1 });
simulationSchema.index({ institution: 1, status: 1 });
simulationSchema.index({ starterKey: 1 }, { unique: true, partialFilterExpression: { starterKey: { $type: "string" } } });

const Simulation = mongoose.models.Simulation ?? mongoose.model("Simulation", simulationSchema);

export default Simulation;
