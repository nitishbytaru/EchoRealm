import { redis } from "../config/redis.js";
import { HttpError } from "./validate.js";

const MAX_WRONG = 10;
const WINDOW_MS = 15 * 60 * 1000;

/**
 * Stops password guessing: after 10 wrong passwords in 15 minutes, an account takes no more tries until the time is up.
 * Counted per account, since behind a proxy all visitors can seem to share one address.
 * Counted in Redis when there is one, so restarts and several servers don't reset it; otherwise in memory.
 */
const tries = new Map();
const keyOf = (userId) => `echorealm:login:${userId}`;

const countInMemory = (id, now) => {
  let entry = tries.get(id);
  if (!entry || entry.until <= now) {
    entry = { count: 0, until: now + WINDOW_MS };
    tries.set(id, entry);
  }
  entry.count += 1;
  return { count: entry.count, msLeft: entry.until - now };
};

const countInRedis = async (id) => {
  const key = keyOf(id);
  // One step, so a counter can never be left without an end time.
  const [count, , msLeft] = await redis.multi().incr(key).pExpire(key, WINDOW_MS, "NX").pTTL(key).exec();
  return { count, msLeft };
};

/** Call before checking the password, so many guesses at once are all counted. */
export const countLoginTry = async (userId, now = Date.now()) => {
  const id = String(userId);
  const { count, msLeft } = redis?.isReady
    ? await countInRedis(id).catch(() => countInMemory(id, now))
    : countInMemory(id, now);
  if (count > MAX_WRONG) {
    const minutes = Math.ceil(msLeft / 60000);
    throw new HttpError(429, `Too many wrong passwords. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`);
  }
};

/** The password was right: start over. */
export const clearLoginTries = async (userId) => {
  tries.delete(String(userId));
  if (redis?.isReady) await redis.del(keyOf(userId)).catch(() => {});
};
