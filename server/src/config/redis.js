import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";

/**
 * Optional. With REDIS_URL set, several server processes share login limits and live events.
 * Without it, or while Redis is down, each process works on its own.
 */
const url = process.env.REDIS_URL;

const connect = (options) => {
  const client = createClient({ url, ...options });
  let down = false;
  client.on("error", (error) => {
    if (!down) console.log("Redis is unavailable, carrying on without it:", error.message || error.code);
    down = true;
  });
  client.on("ready", () => {
    down = false;
    console.log("Redis connected");
  });
  client.connect().catch(() => {}); // reported above; it keeps retrying by itself
  return client;
};

// Fail at once while disconnected, so nobody's login waits for Redis.
export const redis = url ? connect({ disableOfflineQueue: true }) : null;

/** Passes live events between server processes. */
export const shareLiveEvents = (io) => {
  if (!redis) return;
  // The adapter doesn't catch failed sends, and one would crash the server. People here already
  // have the event, so a lost copy for other servers is fine.
  const publish = redis.publish.bind(redis);
  redis.publish = (...args) => publish(...args).catch(() => {});
  io.adapter(createAdapter(redis, connect()));
};
