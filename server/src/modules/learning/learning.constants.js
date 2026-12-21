// To add a disaster category later, append it here (and its label/icon in
// client/src/features/learning/constants.js). Stored values never change.
export const CATEGORIES = Object.freeze([
  "earthquake",
  "flood",
  "cyclone",
  "fire",
  "landslide",
  "tsunami",
  "drought",
  "heatwave",
  "lightning",
  "industrial_accident",
  "biological_hazard",
  "other",
]);

export const DIFFICULTIES = Object.freeze(["beginner", "intermediate", "advanced"]);

export const SCOPES = Object.freeze({ GLOBAL: "global", INSTITUTION: "institution" });

export const MODULE_STATUSES = Object.freeze({ DRAFT: "draft", IN_REVIEW: "in_review", PUBLISHED: "published" });

export const CONTENT_TYPES = Object.freeze(["text", "image", "video", "mixed"]);

export const LIMITS = Object.freeze({
  titleMin: 3,
  titleMax: 150,
  moduleDescriptionMin: 10,
  moduleDescriptionMax: 2000,
  lessonDescriptionMax: 500,
  lessonContentMax: 20_000,
  objectiveMin: 3,
  objectiveMax: 200,
  objectivesMax: 10,
  moduleDurationMax: 600, // minutes
  lessonDurationMax: 240, // minutes
  lessonsPerModuleMax: 200,
});

/** "  Fire   Safety " and "fire safety" are the same title for duplicate checks. */
export const titleKey = (title) => title.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Which media a lesson needs for its content type. Returns a list of
 * { field, message } problems (empty when valid). Shared by the request
 * validation and the database model.
 */
export const lessonContentIssues = ({ contentType, content, imageUrl, videoUrl }) => {
  const issues = [];
  const has = (value) => typeof value === "string" && value.trim() !== "";
  if ((contentType === "text" || contentType === "mixed") && !has(content)) {
    issues.push({ field: "content", message: "Add the lesson text" });
  }
  if (contentType === "image" && !has(imageUrl)) issues.push({ field: "imageUrl", message: "Add an image URL" });
  if (contentType === "video" && !has(videoUrl)) issues.push({ field: "videoUrl", message: "Add a video URL" });
  if (contentType === "mixed" && !has(imageUrl) && !has(videoUrl)) {
    issues.push({ field: "imageUrl", message: "Mixed lessons need an image or a video as well as text" });
  }
  return issues;
};
