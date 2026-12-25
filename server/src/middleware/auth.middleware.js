import jwt from "jsonwebtoken";
import { User } from "../features/user/models/user.model.js";
import { asyncHandler } from "../utils/async_handler.js";

/** The user ID in a session token, or null if it's missing, expired, or the account is gone. */
export const userIdFromToken = async (token) => {
  if (!token) return null;
  try {
    const { _id } = jwt.verify(token, process.env.JWT_SECRET);
    return (await User.exists({ _id })) ? String(_id) : null;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null;
    throw error; // e.g. the database is down: not the same as being signed out
  }
};

const isAuthenticated = asyncHandler(async (req, res, next) => {
  const userId = await userIdFromToken(req.cookies["echo-token"]);
  if (!userId) return res.status(401).json({ message: "Your session has ended. Please log in again." });
  req.user = userId;
  next();
});

export { isAuthenticated };
