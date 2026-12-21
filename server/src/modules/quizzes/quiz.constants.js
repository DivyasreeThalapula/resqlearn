export const QUIZ_STATUSES = Object.freeze({ DRAFT: "draft", IN_REVIEW: "in_review", PUBLISHED: "published" });

export const ATTEMPT_STATUSES = Object.freeze({
  IN_PROGRESS: "in_progress",
  SUBMITTED: "submitted", // the learner submitted in time
  EXPIRED: "expired", // the time limit ran out; answers saved before then were marked
});

export const OPTION_COUNT = 4;

export const QUIZ_LIMITS = Object.freeze({
  titleMin: 3,
  titleMax: 150,
  descriptionMax: 2000,
  questionMin: 5,
  questionMax: 1000,
  optionMax: 300,
  explanationMin: 3,
  explanationMax: 2000,
  marksMax: 100,
  questionsMax: 100,
  timeLimitMax: 300, // minutes
  maxAttemptsMax: 20,
});

export const QUIZ_DEFAULTS = Object.freeze({ passingScore: 60, maxAttempts: 3 });

export const LOCKED_MESSAGE =
  "Learners have already attempted this quiz, so its questions and scoring settings are locked to keep results fair. Create a new quiz to make changes.";
