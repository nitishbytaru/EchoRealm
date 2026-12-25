// Needs a local Redis in TEST_REDIS_URL; skipped without one.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { createClient } from "redis";
import { room, settle, startServer } from "./helpers.js";

const url = process.env.TEST_REDIS_URL;
if (url && !/^redis:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) throw new Error("TEST_REDIS_URL must be a local Redis");
const options = { skip: !url && "set TEST_REDIS_URL to run" };

// Servers reach Redis through this, so a test can cut the line.
const lines = new Set();
const proxy = net.createServer((socket) => {
  const { hostname, port } = new URL(url);
  const redis = net.connect(Number(port), hostname);
  for (const [a, b] of [[socket, redis], [redis, socket]]) {
    lines.add(a);
    a.pipe(b);
    a.on("error", () => {});
    a.on("close", () => b.destroy());
  }
});
const open = (port = 0) => new Promise((ok) => proxy.listen(port, "127.0.0.1", () => ok(proxy.address().port)));
const cut = () => {
  proxy.close();
  lines.forEach((l) => l.destroy());
  lines.clear();
};

let one, two, ann, bob, port;
before(async () => {
  if (!url) return;
  port = await open();
  const env = { REDIS_URL: `redis://127.0.0.1:${port}` };
  one = await startServer("redis", { env });
  two = await startServer("redis", { env, keepData: true });
  [ann, bob] = [await one.register("ann"), await one.register("bob")];
  await one.befriend(ann, bob);
  await settle(300);
});
after(async () => {
  if (!url) return;
  await two.stop();
  await one.stop();
  cut();
  const redis = await createClient({ url }).connect();
  await redis.del([ann, bob].map((u) => `echorealm:login:${u._id}`));
  await redis.close();
});

const login = (server, username, password) => server.call(null, "POST", "/api/auth/login", { username, password });
const send = (server, message) => server.call(ann, "POST", "/api/echoLink/messages", { message, receiver: bob._id });
const heard = (socket, text) => socket.events.filter((e) => JSON.stringify(e.payload ?? null).includes(text)).length > 0;

test("a message sent through one server arrives live on another, and only for that person", options, async () => {
  const [onTwo, eveSocket] = [await two.socket(bob), await two.socket(await one.register("eve"))];
  const res = await send(one, "across servers");
  assert.ok(res.ok, res.text);
  await settle(300);
  assert.ok(heard(onTwo, "across servers"));
  assert.ok(!heard(eveSocket, "across servers"));
});

test("wrong passwords are counted across servers, and a right one resets the count", options, async () => {
  for (let i = 0; i < 9; i++) await login(i % 2 ? one : two, "bob", "wrong-1");
  assert.equal((await login(one, "bob", "secret1")).status, 201);
  const tries = [];
  for (let i = 0; i < 11; i++) tries.push((await login(i % 2 ? one : two, "bob", "wrong-1")).status);
  assert.deepEqual([tries[9], tries[10]], [403, 429]);
  assert.match((await login(two, "bob", "secret1")).data.message, /Try again in 15 minutes/);
});

test("losing Redis doesn't stop logins or live messages, and it recovers", options, async () => {
  const [near, far] = [await one.socket(bob), await two.socket(bob)];
  cut();
  await settle(200);
  const started = Date.now();
  assert.equal((await login(one, "ann", "secret1")).status, 201);
  assert.ok((await send(one, "while redis is down")).ok);
  assert.ok(Date.now() - started < 3000, "must not wait for Redis");
  await settle(200);
  assert.ok(heard(near, "while redis is down"));

  await open(port);
  let back = false;
  for (let i = 0; i < 20 && !back; i++) {
    await settle(400);
    await send(one, `back ${i}`);
    await settle(100);
    back = heard(far, "back ");
  }
  assert.ok(back, "live events cross servers again");
});
