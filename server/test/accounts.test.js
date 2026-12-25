import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { form, png, room, startServer } from "./helpers.js";

let s;
before(async () => (s = await startServer("accounts")));
after(() => s.stop());

const login = (body) => s.call(null, "POST", "/api/auth/login", body);

test("a username with spaces can log in again after registering", async () => {
  const u = await s.register("Mary Ann Lee", { email: "mary@test.dev" });
  assert.equal(u.username, "mary_ann_lee");
  assert.ok((await login({ username: "Mary Ann Lee", password: "secret1" })).ok);
  assert.ok((await login({ username: "mary_ann_lee", password: "secret1" })).ok);
});

test("accounts already stored with a space can log in", async () => {
  await s.register("legacy_space");
  await s.db.collection("users").updateOne({ username: "legacy_space" }, { $set: { username: "legacy space" } });
  assert.ok((await login({ username: "legacy space", password: "secret1" })).ok);
});

test("registration refuses bad input with a 400", async () => {
  const good = { username: "good", email: "good@test.dev", password: "secret1" };
  for (const bad of [
    { username: undefined }, { username: "   " }, { username: { a: 1 } }, { username: "anonymous" }, { username: "a/b" },
    { username: "x".repeat(31) }, { email: "nope" }, { password: undefined }, { password: "12345" },
  ]) {
    const res = await s.call(null, "POST", "/api/auth/register", { ...good, ...bad });
    assert.equal(res.status, 400, JSON.stringify(bad));
    assert.ok(res.data?.message);
  }
});

test("a taken username is a 409 whatever its capitals", async () => {
  await s.register("taken");
  const res = await s.call(null, "POST", "/api/auth/register", { username: "TAKEN", email: "x@test.dev", password: "secret1" });
  assert.equal(res.status, 409);
});

test("login refuses query objects", async () => {
  for (const body of [{ username: { $ne: "" }, password: "secret1" }, { email: { $ne: "" }, password: "secret1" }, { username: "taken" }]) {
    assert.equal((await login(body)).status, 400, JSON.stringify(body));
  }
});

test("errors are JSON without a stack trace", async () => {
  const u = await s.register("errs");
  const res = await s.call(u, "GET", "/api/user/search/not-an-id");
  assert.equal(res.status, 400);
  assert.ok(res.data?.message);
  assert.ok(!res.text.includes("node_modules"));
});

test("no session is a 401", async () => {
  assert.equal((await s.call(null, "GET", "/api/auth/profile")).status, 401);
});

test("someone with the default picture can change it, and a failed upload keeps the old one", async () => {
  const u = await s.register("pics");
  const fields = { updatedEmail: "pics@test.dev", updatedUsername: "pics" };
  const first = await s.call(u, "PATCH", "/api/user/user", form(fields, { avatar: png }));
  assert.ok(first.ok, first.text);
  s.cloud.failUploads = true;
  const failed = await s.call(u, "PATCH", "/api/user/user", form(fields, { avatar: png }));
  s.cloud.failUploads = false;
  assert.ok(!failed.ok);
  assert.ok(!s.cloud.destroyed.includes(first.data.user.avatar.publicId));
});

test("changing to a taken username is a 409", async () => {
  const u = await s.register("renamer");
  assert.equal((await s.call(u, "PATCH", "/api/user/user", form({ updatedUsername: "taken" }))).status, 409);
});

test("uploads must be images", async () => {
  const u = await s.register("uploader");
  const res = await s.call(u, "PATCH", "/api/user/user", form({ updatedUsername: "uploader" }, { avatar: ["<script>", "x.html", "text/html"] }));
  assert.equal(res.status, 400);
});

test("deleting an account removes it everywhere and ends its session", async () => {
  const [gone, pal, third] = [await s.register("gone"), await s.register("pal"), await s.register("third")];
  await s.befriend(gone, pal);
  await s.befriend(gone, third);
  await s.call(gone, "POST", "/api/echoShout/messages", form({ message: "bye all" }));
  await s.call(gone, "POST", "/api/echoMumble/mumbles", { message: "bye", receiver: pal._id });
  await s.call(gone, "POST", "/api/echoLink/messages", form({ message: "bye pal", receiver: pal._id }));
  await s.call(gone, "POST", "/api/echoLink/groupChat/create", form({ groupName: "g", groupMembers: JSON.stringify([{ id: pal._id }]) }, { groupProfilePicture: png }));

  assert.ok((await s.call(gone, "DELETE", "/api/user/account")).ok);

  const count = (name, q) => s.db.collection(name).countDocuments(q);
  assert.equal(await count("users", { username: "gone" }), 0);
  assert.equal(await count("echoshouts", { message: "bye all" }), 0);
  assert.equal(await count("echomumbles", { message: "bye" }), 0);
  assert.equal(await count("echolinks", { uniqueChatId: room(gone, pal) }), 0);
  const friends = (await s.call(pal, "GET", "/api/friends")).data.myFriendList.friends;
  assert.equal(friends.length, 0);
  const raw = await s.db.collection("userfriends").find().toArray();
  assert.ok(!JSON.stringify(raw).includes(gone._id));
  const group = await s.db.collection("groupchatrooms").findOne({ groupName: "g" });
  assert.equal(String(group.admin), pal._id, "the group gets a new admin");
  assert.equal((await s.call(gone, "GET", "/api/auth/profile")).status, 401);
});

test("ten wrong passwords pause an account, even for the right one, without affecting others", async () => {
  await s.register("guessed");
  await s.register("bystander");
  const login = (username, password) => s.call(null, "POST", "/api/auth/login", { username, password });

  // A right password starts the count again.
  for (let i = 0; i < 9; i++) assert.equal((await login("guessed", "wrong-one")).status, 403);
  assert.equal((await login("guessed", "secret1")).status, 201);

  // All at once, as a guessing script would.
  const guesses = await Promise.all(Array.from({ length: 15 }, () => login("guessed", "wrong-one")));
  assert.equal(guesses.filter((r) => r.status === 403).length, 10);
  assert.equal(guesses.filter((r) => r.status === 429).length, 5);
  const refused = await login("Guessed ", "secret1");
  assert.equal(refused.status, 429);
  assert.match(refused.data.message, /Try again in 15 minutes/);
  assert.equal((await login("bystander", "secret1")).status, 201);
});

test("a paused account opens again when the time is up", async () => {
  const { countLoginTry } = await import("../src/utils/login_limit.js");
  const start = Date.now();
  for (let i = 0; i < 10; i++) await countLoginTry("someone", start);
  await assert.rejects(() => countLoginTry("someone", start + 14.5 * 60_000), { status: 429, message: /in 1 minute\./ });
  await countLoginTry("someone", start + 15 * 60_000);
});

test("only the project's own websites may call the server from a browser", async () => {
  const allowed = async (origin) => (await fetch(`${s.base}/api/auth/login`, { method: "OPTIONS", headers: { origin, "access-control-request-method": "POST" } })).headers.get("access-control-allow-origin");
  const live = "https://echorealm-nitishbytarus-projects.vercel.app";
  assert.equal(await allowed(live), live);
  assert.equal(await allowed("https://evil.example"), null);
});

test("another website can't post with someone's cookie", async () => {
  const victim = await s.register("victim");
  const post = (origin) =>
    fetch(`${s.base}/api/echoShout/messages`, { method: "POST", headers: { origin, cookie: victim.cookie, "content-type": "application/x-www-form-urlencoded" }, body: "message=forged" });
  assert.equal((await post("https://evil.example")).status, 403);
  assert.equal((await post("null")).status, 403);
  assert.equal((await post("http://localhost:3000")).status, 202);
});
