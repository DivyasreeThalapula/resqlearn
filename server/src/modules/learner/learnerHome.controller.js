import { getLearnerHome } from "./learnerHome.service.js";

export const home = async (req, res, next) => {
  try {
    const data = await getLearnerHome(req.user);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};
