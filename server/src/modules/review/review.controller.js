import {
  addReviewComment,
  approveAndPublish,
  getReviewHistory,
  listReviewQueue,
  requestChanges,
  submitForReview,
} from "./review.service.js";

/** Builds review handlers for a specific entityType ("module" | "quiz" | "simulation") and req key. */
export const createEntityReviewHandlers = (entityType, reqKey, serializeEntity) => ({
  getHistory: async (req, res) => {
    const review = await getReviewHistory(entityType, req[reqKey], req.user);
    res.status(200).json({ success: true, review });
  },

  submit: async (req, res) => {
    const updated = await submitForReview(entityType, req[reqKey], req.user, req.body);
    res.status(200).json({
      success: true,
      message: "Submitted for review",
      [reqKey]: serializeEntity(updated, req.user),
    });
  },

  approve: async (req, res) => {
    const updated = await approveAndPublish(entityType, req[reqKey], req.user, req.body);
    res.status(200).json({
      success: true,
      message: "Approved and published",
      [reqKey]: serializeEntity(updated, req.user),
    });
  },

  requestChanges: async (req, res) => {
    const updated = await requestChanges(entityType, req[reqKey], req.user, req.body);
    res.status(200).json({
      success: true,
      message: "Changes requested; returned to draft",
      [reqKey]: serializeEntity(updated, req.user),
    });
  },

  addComment: async (req, res) => {
    const comment = await addReviewComment(entityType, req[reqKey], req.user, req.body);
    res.status(201).json({ success: true, comment });
  },
});

export const queue = async (req, res) => {
  const items = await listReviewQueue(req.user);
  res.status(200).json({ success: true, items });
};
