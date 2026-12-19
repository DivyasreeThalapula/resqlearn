import config from "../../config/env.js";
import ApiError from "../../utils/ApiError.js";
import { toPublicUser } from "../users/user.serializer.js";
import { acceptNotice, anonymiseUser, currentNotice, exportFileName, exportUserData, setStudentConsent } from "./privacy.service.js";

/** Public: the current notice version and whether people may register themselves. */
export const getNotice = (req, res) => {
  res.status(200).json({
    success: true,
    notice: currentNotice(),
    publicRegistration: config.privacy.publicRegistration,
  });
};

export const acceptCurrentNotice = async (req, res) => {
  const user = await acceptNotice(req.user, req.body.version);
  res.status(200).json({ success: true, message: "Thank you. Your acceptance has been recorded.", user: toPublicUser(user) });
};

/** Sends an export as a JSON download that browsers and proxies never cache. */
export const sendExport = async (res, user) => {
  const data = await exportUserData(user);
  res.set("Cache-Control", "no-store");
  res.setHeader("Content-Disposition", `attachment; filename="${exportFileName(user)}"`);
  res.status(200).json(data);
};

export const exportMyData = (req, res) => sendExport(res, req.user);

/** Admin actions on one person. `loadTarget(req)` finds them within the admin's scope (or throws 404). */
export const exportPerson = (loadTarget) => async (req, res) => sendExport(res, await loadTarget(req));

export const anonymisePerson = (loadTarget) => async (req, res) => {
  const target = await loadTarget(req);
  if (String(target._id) === String(req.user._id)) throw ApiError.forbidden("You can't delete your own account here");
  if (req.body.confirmEmail !== target.email) {
    throw ApiError.badRequest("The email you typed doesn't match this account", [
      { field: "confirmEmail", message: "Type the person's email exactly to confirm" },
    ]);
  }
  await anonymiseUser(target);
  res.status(200).json({
    success: true,
    message: "Personal data deleted. Their quiz results and progress remain only as anonymised statistics.",
  });
};

export const updateStudentConsent = (loadTarget) => async (req, res) => {
  const student = await setStudentConsent(await loadTarget(req), req.user, req.body);
  res.status(200).json({ success: true, message: "Consent details saved", user: toPublicUser(student) });
};
