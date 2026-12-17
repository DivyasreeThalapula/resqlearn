import mongoose from "mongoose";
import { isSafeImageUrl, isSafeVideoUrl } from "../../utils/mediaUrls.js";
import { CONTENT_TYPES, LIMITS, lessonContentIssues } from "./learning.constants.js";

const lessonSchema = new mongoose.Schema(
  {
    module: { type: mongoose.Schema.Types.ObjectId, ref: "LearningModule", required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: LIMITS.titleMin, maxlength: LIMITS.titleMax },
    description: { type: String, trim: true, maxlength: LIMITS.lessonDescriptionMax, default: null },
    contentType: { type: String, enum: CONTENT_TYPES, required: true },
    // Plain text only: it is shown as text, never rendered as HTML.
    content: { type: String, maxlength: LIMITS.lessonContentMax, default: null },
    imageUrl: {
      type: String,
      default: null,
      validate: { validator: (v) => v == null || isSafeImageUrl(v), message: "Image must be a safe https URL" },
    },
    videoUrl: {
      type: String,
      default: null,
      validate: { validator: (v) => v == null || isSafeVideoUrl(v), message: "Video must be a YouTube, Vimeo or https video file URL" },
    },
    // 1, 2, 3, ... within the module.
    order: { type: Number, required: true, min: 1 },
    estimatedDuration: { type: Number, required: true, min: 1, max: LIMITS.lessonDurationMax }, // minutes
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

lessonSchema.pre("validate", function checkContent() {
  for (const { field, message } of lessonContentIssues(this)) this.invalidate(field, message);
  if (!Number.isInteger(this.order)) this.invalidate("order", "Order must be a whole number");
  if (!Number.isInteger(this.estimatedDuration)) {
    this.invalidate("estimatedDuration", "Estimated duration must be a whole number of minutes");
  }
});

lessonSchema.index({ module: 1, order: 1 });

const Lesson = mongoose.models.Lesson ?? mongoose.model("Lesson", lessonSchema);

export default Lesson;
