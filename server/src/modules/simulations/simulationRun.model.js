import mongoose from "mongoose";
import { RUN_STATUSES, SAFETY_RATINGS } from "./simulation.constants.js";
import { sceneSchema } from "./simulation.model.js";

const { ObjectId } = mongoose.Schema.Types;

/** One decision the learner made: which scene they were in, which choice they picked. */
const stepSchema = new mongoose.Schema(
  {
    scene: { type: String, required: true }, // scene key
    choice: { type: ObjectId, required: true }, // choice _id
    points: { type: Number, required: true, min: 0 },
    at: { type: Date, required: true },
  },
  { _id: false }
);

/**
 * One learner's go at a simulation. `scenes` is a frozen copy taken when the run
 * starts, so editing the simulation later never changes a run in progress.
 * Everything that happens in a run is decided on the server from this copy.
 */
const simulationRunSchema = new mongoose.Schema(
  {
    simulation: { type: ObjectId, ref: "Simulation", required: true },
    user: { type: ObjectId, ref: "User", required: true },
    // The learner's institution when they started; lets institution admins see their results.
    institution: { type: ObjectId, ref: "Institution", default: null },
    runNumber: { type: Number, required: true, min: 1 },
    status: { type: String, enum: Object.values(RUN_STATUSES), default: RUN_STATUSES.IN_PROGRESS },
    startScene: { type: String, required: true },
    scenes: { type: [sceneSchema], required: true },
    currentScene: { type: String, required: true }, // key; an ending once the run is completed
    steps: { type: [stepSchema], default: [] },
    // Bumped on every step. A choice must quote the revision it was made on, so
    // a double click or a stale page can't submit the same step twice.
    revision: { type: Number, default: 0 },
    pointsEarned: { type: Number, default: 0 },
    maxPoints: { type: Number, required: true }, // best possible total on this scenario, from the frozen copy
    outcome: { type: String, enum: SAFETY_RATINGS, default: undefined }, // set when the run completes
    startedAt: { type: Date, required: true },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Run numbers are unique per learner and simulation.
simulationRunSchema.index({ simulation: 1, user: 1, runNumber: 1 }, { unique: true });
// At most one unfinished run per learner and simulation.
simulationRunSchema.index(
  { simulation: 1, user: 1 },
  { unique: true, partialFilterExpression: { status: RUN_STATUSES.IN_PROGRESS }, name: "one_in_progress_per_user_simulation" }
);
simulationRunSchema.index({ user: 1, createdAt: -1 });
simulationRunSchema.index({ simulation: 1, institution: 1, createdAt: -1 });

const SimulationRun = mongoose.models.SimulationRun ?? mongoose.model("SimulationRun", simulationRunSchema);

export default SimulationRun;
