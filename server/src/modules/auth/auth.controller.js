import Institution from "../institutions/institution.model.js";
import { toPublicUser } from "../users/user.serializer.js";
import { authenticateUser, registerUser } from "./auth.service.js";
import { changeOwnPassword, revokeAllSessions } from "./account.service.js";
import { clearAuthCookie, issueSession } from "./auth.cookies.js";

export const register = async (req, res) => {
  const user = await registerUser(req.body);
  res.status(201).json({
    success: true,
    message: "Account created successfully. Please log in.",
    user: toPublicUser(user),
  });
};

export const login = async (req, res) => {
  const user = await authenticateUser(req.body);
  issueSession(res, user);
  // The token lives only in the HTTP-only cookie; it is never in the response body.
  res.status(200).json({ success: true, message: "Logged in successfully", user: toPublicUser(user) });
};

export const logout = (req, res) => {
  clearAuthCookie(res);
  res.status(200).json({ success: true, message: "Logged out successfully" });
};

export const getCurrentUser = async (req, res) => {
  // The institution's name is shown on the profile page. Members can't read
  // institution records themselves, so it comes with "who am I".
  const institution = req.user.institution
    ? await Institution.findById(req.user.institution).select("name").lean()
    : null;
  res.status(200).json({
    success: true,
    user: { ...toPublicUser(req.user), institutionName: institution?.name ?? null },
  });
};

export const changePassword = async (req, res) => {
  const user = await changeOwnPassword(req.user, req.body);
  // Every older session has just ended; this browser gets a fresh one so the
  // user stays signed in here.
  issueSession(res, user);
  res.status(200).json({
    success: true,
    message: "Password changed. You have been signed out on all other devices.",
    user: toPublicUser(user),
  });
};

export const revokeSessions = async (req, res) => {
  const user = await revokeAllSessions(req.user);
  issueSession(res, user);
  res.status(200).json({ success: true, message: "Signed out of all other devices." });
};
