import { HttpError } from "./validate.js";

const MAX_WRONG = 10;
const WINDOW_MS = 15 * 60 * 1000;

/**
 * Stops password guessing: after 10 wrong passwords in 15 minutes, an account takes no more tries until the time is up.
 * Counted per account, since behind a proxy all visitors can seem to share one address.
 * shortcut: kept in memory, so it restarts with the server and covers one server process. Move it to the database when running several.
 */
const tries = new Map();

/** Call before checking the password, so many guesses at once are all counted. */
export const countLoginTry = (userId, now = Date.now()) => {
  const id = String(userId);
  let entry = tries.get(id);
  if (!entry || entry.until <= now) {
    entry = { count: 0, until: now + WINDOW_MS };
    tries.set(id, entry);
  }
  if (entry.count >= MAX_WRONG) {
    const minutes = Math.ceil((entry.until - now) / 60000);
    throw new HttpError(429, `Too many wrong passwords. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`);
  }
  entry.count += 1;
};

/** The password was right: start over. */
export const clearLoginTries = (userId) => tries.delete(String(userId));
