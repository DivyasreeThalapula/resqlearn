import { toPublicUser } from "../users/user.serializer.js";
import { authenticateUser, registerUser } from "./auth.service.js";
import { signAccessToken } from "./auth.tokens.js";
import { clearAuthCookie, setAuthCookie } from "./auth.cookies.js";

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
  setAuthCookie(res, signAccessToken(user._id));
  // The token lives only in the HTTP-only cookie; it is never in the response body.
  res.status(200).json({ success: true, message: "Logged in successfully", user: toPublicUser(user) });
};

export const logout = (req, res) => {
  clearAuthCookie(res);
  res.status(200).json({ success: true, message: "Logged out successfully" });
};

export const getCurrentUser = (req, res) => {
  res.status(200).json({ success: true, user: toPublicUser(req.user) });
};
