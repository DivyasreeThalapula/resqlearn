import { Router } from "express";
import { authenticateAllowingPendingConsent } from "../../middleware/authenticate.js";
import { validateBody } from "../../middleware/validate.js";
import { acceptCurrentNotice, exportMyData, getNotice } from "./privacy.controller.js";
import { acceptNoticeSchema } from "./privacy.schemas.js";

const createPrivacyRouter = () => {
  const router = Router();
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.get("/notice", getNotice);
  // Open to students still waiting for guardian consent, so they can read and accept the notice.
  router.post("/notice/accept", authenticateAllowingPendingConsent, validateBody(acceptNoticeSchema), acceptCurrentNotice);
  router.get("/my-data", authenticateAllowingPendingConsent, exportMyData);
  return router;
};

export default createPrivacyRouter;
