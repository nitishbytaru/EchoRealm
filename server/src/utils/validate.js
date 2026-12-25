import mongoose from "mongoose";

/** An error the client can show: the error handler sends its status and message as JSON. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const MESSAGE_LIMIT = 55; // same limit as the composers in the client
const MIN_PASSWORD = 6;

export const isId = (id) => typeof id === "string" && /^[a-f\d]{24}$/i.test(id);

export const requireId = (id, message = "That link isn't valid.") => {
  if (!isId(id)) throw new HttpError(400, message);
  return id;
};

/** Text is optional when there's a picture. */
export const cleanMessage = (message, picture) => {
  if (picture && (message === undefined || (typeof message === "string" && !message.trim()))) return "";
  if (typeof message !== "string" || !message.trim()) throw new HttpError(400, "Enter a message.");
  if (message.length > MESSAGE_LIMIT) throw new HttpError(400, `Messages can be up to ${MESSAGE_LIMIT} characters.`);
  return message;
};

/** Optional ID the client attaches to a send, so a retry isn't saved twice. */
export const cleanClientId = (id) => (typeof id === "string" && id.length > 0 && id.length <= 64 ? id : undefined);

/** Stored form of a username: lowercase, spaces as underscores. */
export const toUsername = (name) => String(name).trim().replace(/\s+/g, "_").toLowerCase();

export const cleanUsername = (name) => {
  const username = typeof name === "string" ? toUsername(name) : "";
  if (!username) throw new HttpError(400, "Enter a username.");
  if (username.length > 30) throw new HttpError(400, "Usernames can be up to 30 characters.");
  // Letters from any language, digits, and _ . -
  if (!/^[\p{L}\p{M}\p{N}_.-]+$/u.test(username)) {
    throw new HttpError(400, "Usernames can use letters, numbers, dots, dashes and underscores.");
  }
  // Anonymous posts are stored under this name.
  if (username === "anonymous") throw new HttpError(400, "That username isn't available.");
  return username;
};

export const cleanEmail = (value) => {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
  return email;
};

export const cleanPassword = (password) => {
  if (typeof password !== "string" || password.length < MIN_PASSWORD) {
    throw new HttpError(400, `Use a password with at least ${MIN_PASSWORD} characters.`);
  }
  return password;
};

export const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const parseJson = (text, message) => {
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, message);
  }
};

/** Page and limit from a query string, kept within sane bounds. */
export const paging = ({ page, limit }) => ({
  page: Math.max(1, parseInt(page, 10) || 1),
  limit: parseInt(limit, 10) > 0 ? Math.min(100, parseInt(limit, 10)) : 7,
});

// Last stop for every error: always JSON, never a stack trace.
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
  if (err?.code === 11000) return res.status(409).json({ message: "That username or email is already taken." });
  if (err instanceof mongoose.Error.CastError || err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ message: "Some of that information isn't valid." });
  }
  if (err?.name === "MulterError") {
    const tooBig = err.code === "LIMIT_FILE_SIZE";
    return res.status(400).json({ message: tooBig ? "Images can be up to 10 MB." : "That file couldn't be uploaded." });
  }
  if (err?.status >= 400 && err.status < 500) return res.status(err.status).json({ message: "That request isn't valid." });
  console.error("API ERROR:", err);
  res.status(500).json({ message: "Something went wrong. Please try again." });
};
