import { createAssignment, listAssignments } from "./assignment.service.js";

export const create = async (req, res, next) => {
  try {
    const data = await createAssignment(req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

export const list = async (req, res, next) => {
  try {
    const query = req.validated?.query ?? req.query;
    const data = await listAssignments(req.user, query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};
