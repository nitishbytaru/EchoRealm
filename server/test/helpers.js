// Starts the real server against a throwaway local database, plus a fake Cloudinary.
// Never uses .env: MONGO_URL here must point at this machine.
import { spawn } from "node:child_process";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { io as connect } from "socket.io-client";

const MONGO = process.env.TEST_MONGO_URL || "mongodb://127.0.0.1:27017";
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(MONGO)) {
  throw new Error("TEST_MONGO_URL must be a local MongoDB, e.g. mongodb://127.0.0.1:27017");
}
// SERVER_DIR lets the same tests run against another copy of the server.
const SERVER_DIR = process.env.SERVER_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const listen = (server) => new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server.address().port)));

const fakeCloudinary = () => {
  const state = { uploads: 0, destroyed: [], failUploads: false };
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const body = Buffer.concat(chunks).toString("latin1");
      const reply = (code, json) => {
        res.writeHead(code, { "content-type": "application/json" });
        res.end(JSON.stringify(json));
      };
      if (req.url.includes("/destroy")) {
        const id = (body.match(/name="public_id"\r\n\r\n([^\r]*)/) || body.match(/(?:^|&)public_id=([^&]*)/) || [])[1];
        if (!id) return reply(400, { error: { message: "Missing required parameter - public_id" } });
        state.destroyed.push(decodeURIComponent(id));
        return reply(200, { result: "ok" });
      }
      if (state.failUploads) return reply(500, { error: { message: "upload failed" } });
      state.uploads += 1;
      reply(200, { public_id: `img${state.uploads}`, url: `http://img.test/${state.uploads}` });
    });
  });
  return { server, state };
};

/** env: extra settings. keepData: join a database another server is already using. */
export async function startServer(name, { env = {}, keepData = false } = {}) {
  const cloud = fakeCloudinary();
  const cloudPort = await listen(cloud.server);
  const probe = http.createServer();
  const port = await listen(probe);
  await new Promise((ok) => probe.close(ok));

  const dbName = `echorealm_test_${name}`;
  const db = await mongoose.createConnection(`${MONGO}/${dbName}`).asPromise();
  if (!keepData) await db.dropDatabase();

  const child = spawn("node", ["src/index.js"], {
    cwd: SERVER_DIR,
    env: {
      PATH: process.env.PATH,
      PORT: port,
      MONGO_URL: `${MONGO}/${dbName}`,
      JWT_SECRET: "test-secret",
      FRONTEND_URL: "http://localhost:3000",
      CLOUDINARY_URL: `cloudinary://k:s@test?upload_prefix=http://127.0.0.1:${cloudPort}`,
      CLOUDINARY_CLOUD_NAME: "test",
      CLOUDINARY_API_KEY: "k",
      CLOUDINARY_API_SECRET: "s",
      ...env,
    },
  });
  await new Promise((ok, fail) => {
    child.stdout.on("data", (d) => String(d).includes("Server is running") && ok());
    child.on("exit", () => fail(new Error("server exited before it was ready")));
  });

  const base = `http://127.0.0.1:${port}`;
  const sockets = [];

  const call = async (user, method, url, body) => {
    const isForm = body instanceof FormData;
    const res = await fetch(base + url, {
      method,
      headers: { ...(user ? { cookie: user.cookie } : {}), ...(body && !isForm ? { "content-type": "application/json" } : {}) },
      body: isForm ? body : body && JSON.stringify(body),
    });
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {}
    return { status: res.status, ok: res.ok, data, text, headers: res.headers };
  };

  const register = async (username, extra = {}) => {
    const res = await call(null, "POST", "/api/auth/register", { username, email: `${username}@test.dev`, password: "secret1", ...extra });
    if (!res.ok) throw new Error(`register ${username}: ${res.status} ${res.text}`);
    return { ...res.data.user, cookie: res.headers.get("set-cookie").split(";")[0] };
  };

  const befriend = async (a, b) => {
    await call(a, "PATCH", `/api/friends/requests/${b._id}`);
    await call(b, "PUT", "/api/friends/requests", { requestedUserId: a._id, willAccepct: true });
  };

  /** Connects a socket and records every event it gets. */
  const socket = async (user) => {
    const s = connect(base, { transports: ["websocket"], reconnection: false, extraHeaders: user ? { cookie: user.cookie } : {} });
    s.events = [];
    s.onAny((event, payload) => s.events.push({ event, payload }));
    sockets.push(s);
    await new Promise((ok) => {
      s.on("connect", ok);
      s.on("connect_error", ok);
    });
    return s;
  };

  const stop = async () => {
    sockets.forEach((s) => s.close());
    child.kill();
    if (!keepData) await db.dropDatabase();
    await db.close();
    cloud.server.close();
  };

  return { base, call, register, befriend, socket, stop, db, cloud: cloud.state, serverDir: SERVER_DIR };
}

export const room = (a, b) => [a._id, b._id].sort().join("-");
export const settle = (ms = 150) => new Promise((ok) => setTimeout(ok, ms));
export const form = (fields, files = {}) => {
  const f = new FormData();
  Object.entries(fields).forEach(([k, v]) => f.append(k, v));
  Object.entries(files).forEach(([k, [content, name, type]]) => f.append(k, new Blob([content], { type }), name));
  return f;
};
export const png = ["fake-png", "me.png", "image/png"];
