import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { form, settle, startServer } from "./helpers.js";

let s, ann, bob, eve;
before(async () => {
  s = await startServer("social");
  [ann, bob, eve] = [await s.register("ann"), await s.register("bob"), await s.register("eve")];
});
after(() => s.stop());

const mumble = (from, to, message, extra = {}) => s.call(from, "POST", "/api/echoMumble/mumbles", { message, receiver: to._id, ...extra });
const inbox = async (who) => (await s.call(who, "GET", "/api/echoMumble/mumbles")).data.mumbles;
const shout = (who, message, extra = {}) => s.call(who, "POST", "/api/echoShout/messages", form({ message, ...extra }));
const shouts = async (who) => (await s.call(who, "GET", "/api/echoShout/messages?limit=100")).data.messages;

test("nobody can become your friend without a request from them that you accept", async () => {
  const res = await s.call(eve, "PUT", "/api/friends/requests", { requestedUserId: ann._id, willAccepct: true });
  assert.equal(res.status, 404);
  assert.ok(!((await s.call(ann, "GET", "/api/friends")).data.myFriendList?.friends || []).length);
});

test("friend requests: once, not to yourself or a stranger id, and cleared on both sides", async () => {
  const ask = (from, id) => s.call(from, "PATCH", `/api/friends/requests/${id}`);
  assert.equal((await ask(ann, ann._id)).status, 400);
  assert.equal((await ask(ann, "8".repeat(24))).status, 404);
  const sent = await ask(ann, bob._id);
  assert.ok(sent.ok);
  assert.ok(!sent.text.includes("blockedUsers"), "doesn't expose the other person's record");
  // Bob also asks Ann, then accepts hers: neither request may be left over.
  await ask(bob, ann._id);
  await s.call(bob, "PUT", "/api/friends/requests", { requestedUserId: ann._id, willAccepct: true });
  assert.equal((await s.call(ann, "GET", "/api/friends/requests")).data.myFriendRequests.length, 0);
  assert.equal((await s.call(bob, "GET", "/api/friends/requests")).data.myFriendRequests.length, 0);
  assert.equal((await ask(ann, bob._id)).status, 409);
});

test("search treats the text literally and hides private fields", async () => {
  const find = (q) => s.call(ann, "GET", `/api/user/search/username/${encodeURIComponent(q)}`);
  assert.equal((await find("(")).data?.searchedUsersWithFriends?.length, 0);
  assert.equal((await find(".*")).data.searchedUsersWithFriends.length, 0);
  const res = await find("bob");
  assert.equal(res.data.searchedUsersWithFriends.length, 1);
  for (const secret of ["email", "password", "blockedUsers", "isAnonymous"]) assert.ok(!res.text.includes(`"${secret}"`), secret);
});

test("only the owner can pin or delete a Mumble", async () => {
  await mumble(bob, ann, "for ann");
  const id = (await inbox(ann))[0]._id;
  assert.equal((await s.call(eve, "PATCH", `/api/echoMumble/pin/${id}`)).status, 404);
  assert.equal((await s.call(eve, "DELETE", `/api/echoMumble/${id}`)).status, 404);
  assert.equal((await inbox(ann)).length, 1);
});

test("a private, unpinned Mumble can't be liked by others or shown on the profile", async () => {
  const id = (await inbox(ann))[0]._id;
  const top = async () => (await s.call(eve, "GET", `/api/user/mumble/${ann._id}/likes-friends`)).data.userRequestedProfileData;
  assert.equal((await top()).mumbleWithHighestLikes, null);
  assert.equal((await s.call(eve, "PATCH", `/api/echoMumble/like/${id}`)).status, 404);
  await s.call(ann, "PATCH", `/api/echoMumble/pin/${id}`);
  assert.ok((await s.call(eve, "PATCH", `/api/echoMumble/like/${id}`)).ok);
  const after = await top();
  assert.equal(after.mumbleWithHighestLikes.message, "for ann");
  assert.equal(after.mumbleWithHighestLikes.sender.senderId, bob._id);
});

test("the profile counts friends, not records", async () => {
  await s.befriend(ann, eve);
  const res = await s.call(bob, "GET", `/api/user/mumble/${ann._id}/likes-friends`);
  assert.equal(res.data.userRequestedProfileData.friends, 2);
});

test("four pins at most, and deleting pinned Mumbles frees the slots", async () => {
  const pal = await s.register("pinner");
  for (let i = 0; i < 6; i++) await mumble(bob, pal, `note ${i}`);
  const pin = (m) => s.call(pal, "PATCH", `/api/echoMumble/pin/${m._id}`);
  let list = await inbox(pal);
  for (const m of list.slice(0, 4)) assert.ok((await pin(m)).ok);
  assert.equal((await pin(list[4])).status, 400);
  await s.call(pal, "DELETE", `/api/echoMumble/${list[0]._id}`);
  assert.ok((await pin(list[4])).ok);
});

test("Mumbles are checked, and closed inboxes stay closed", async () => {
  for (const [to, text] of [[ann, ""], [ann, "  "], [ann, "x".repeat(56)], [{ _id: "nope" }, "hi"], [{ _id: "9".repeat(24) }, "hi"], [bob, "to me"]]) {
    const res = await mumble(bob, to, text);
    assert.ok(res.status >= 400 && res.status < 500, `${text} → ${res.status}`);
  }
  const closed = await s.register("closed");
  await s.call(closed, "PATCH", "/api/user/user", form({ updatedIsAcceptingMumbles: "false" }));
  assert.equal((await mumble(bob, closed, "knock")).status, 403);
});

test("anonymous Mumbles carry no trace of the sender", async () => {
  const target = await s.register("target");
  const res = await mumble(bob, target, "guess who", { isAnonymous: true });
  assert.ok(res.ok);
  assert.ok(!JSON.stringify(await s.db.collection("echomumbles").findOne({ message: "guess who" })).includes(bob._id));
});

test("deleting received and sent Mumbles does what it says", async () => {
  const [from, to] = [await s.register("from"), await s.register("to")];
  await mumble(from, to, "one");
  await mumble(to, from, "two");
  assert.ok((await s.call(from, "DELETE", "/api/echoMumble/sent")).ok);
  assert.equal((await inbox(to)).length, 0);
  assert.equal((await inbox(from)).length, 1);
  assert.ok((await s.call(from, "DELETE", "/api/echoMumble/recieved")).ok);
  assert.equal((await inbox(from)).length, 0);
});

test("EchoShout needs a session and checks its input", async () => {
  assert.equal((await s.call(null, "GET", "/api/echoShout/messages")).status, 401);
  assert.equal((await shout(ann, "   ")).status, 400);
  assert.equal((await shout(ann, "x".repeat(56))).status, 400);
  assert.equal((await shout(ann, "hi", { mentions: "{oops" })).status, 400);
  const res = await shout(ann, "hey bob", { mentions: JSON.stringify([bob]) });
  assert.deepEqual(res.data.latestEchoShoutMessage.mentions.map((m) => m.username), ["bob"]);
});

test("a retried shout or Mumble with the same clientId is saved once", async () => {
  await shout(ann, "shout once", { clientId: "s1" });
  await shout(ann, "shout once", { clientId: "s1" });
  assert.equal((await shouts(ann)).filter((m) => m.message === "shout once").length, 1);
  await mumble(bob, eve, "mumble once", { clientId: "m1" });
  await mumble(bob, eve, "mumble once", { clientId: "m1" });
  assert.equal((await inbox(eve)).filter((m) => m.message === "mumble once").length, 1);
});

test("renaming keeps your posts yours, and deleting posts removes only yours", async () => {
  const u = await s.register("oldname");
  await shout(u, "mine");
  await s.call(u, "PATCH", "/api/user/user", form({ updatedUsername: "newname" }));
  assert.equal((await shouts(ann)).find((m) => m.message === "mine").sender, "newname");
  assert.ok((await s.call(u, "DELETE", "/api/echoShout/messages")).ok);
  const left = (await shouts(ann)).map((m) => m.message);
  assert.ok(!left.includes("mine") && left.includes("hey bob"));
});

test("shouts page from newest to oldest with nothing skipped", async () => {
  for (let i = 0; i < 5; i++) await shout(ann, `page ${i}`);
  const page = async (n) => (await s.call(ann, "GET", `/api/echoShout/messages?page=${n}&limit=2`)).data;
  const [p1, p2] = [await page(1), await page(2)];
  assert.deepEqual([...p2.messages, ...p1.messages].map((m) => m.message), ["page 1", "page 2", "page 3", "page 4"]);
  assert.equal(p1.hasMoreMessages, true);
});

test("Mumbles and requests arrive live only for the person they're for", async () => {
  const lone = await s.register("lone");
  const [mine, spy] = [await s.socket(lone), await s.socket(eve)];
  mine.emit("joinMyPersonalRoom", lone._id);
  spy.emit("joinMyPersonalRoom", lone._id);
  await settle();
  await mumble(bob, lone, "psst");
  await s.call(bob, "PATCH", `/api/friends/requests/${lone._id}`);
  await settle();
  assert.deepEqual(mine.events.map((e) => e.event).sort(), ["New_mumble_sent", "friendRequestReceived"]);
  assert.equal(spy.events.length, 0);
});
