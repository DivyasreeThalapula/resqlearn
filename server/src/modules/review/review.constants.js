export const ENTITY_TYPES = Object.freeze({
  MODULE: "module",
  QUIZ: "quiz",
  SIMULATION: "simulation",
})

export const REVIEW_ACTIONS = Object.freeze({
  SUBMITTED: "submitted",
  COMMENT: "comment",
  APPROVED: "approved",
  CHANGES_REQUESTED: "changes_requested",
  UNPUBLISHED: "unpublished",
  EDITED: "edited",
});

export const REVIEW_DECISIONS = Object.freeze({
  APPROVED: "approved",
  CHANGES_REQUESTED: "changes_requested",
});

export const REVIEW_LIMITS = Object.freeze({
  commentMin: 3,
  commentMax: 2000,
  refsMax: 10,
  refTitleMin: 3,
  refTitleMax: 200,
  refOrgMin: 2,
  refOrgMax: 150,
  refSectionMax: 150,
  refNotesMax: 500,
});
