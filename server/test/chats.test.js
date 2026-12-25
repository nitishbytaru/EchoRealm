import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { form, png, room, settle, startServer } from "./helpers.js";

let s, ann, bob, eve;
before(async () => {
  s = await startServer("chats");
  [ann, bob, eve] = [await s.register("ann"), await s.register("bob"), await s.register("eve")];
  await s.befriend(ann, bob);
});
after(() => s.stop());

const send = (from, to, message, extra = {}) => s.call(from, "POST", "/api/echoLink/messages", form({ message, receiver: to._id, ...extra }));
const read = (who, id, q = "") => s.call(who, "GET", `/api/echoLink/messages/${id}${q}`);
const makeGroup = async (admin, members, groupName = "crew") =>
  (await s.call(admin, "POST", "/api/echoLink/groupChat/create", form({ groupName, groupMembers: JSON.stringify(members.map((m) => ({ id: m._id }))) }, { groupProfilePicture: png }))).data.newGroupDetails;

test("only the two people in a chat can read, mark, clear or delete it", async () => {
  await send(ann, bob, "secret");
  const id = room(ann, bob);
  for (const [method, url] of [["GET", `messages/${id}`], ["PATCH", `messages/${id}`], ["DELETE", `chats/${id}`], ["DELETE", `chatRoom/${id}`]]) {
    assert.equal((await s.call(eve, method, `/api/echoLink/${url}`)).status, 403, `${method} ${url}`);
  }
  assert.equal((await read(bob, id)).data.messages.at(-1).message, "secret");
});

test("live private messages reach only the two people, with no room to join", async () => {
  const [a, b, e, nobody] = [await s.socket(ann), await s.socket(bob), await s.socket(eve), await s.socket(null)];
  e.emit("joinEchoLink", room(ann, bob));
  e.emit("joinMyPersonalRoom", bob._id);
  nobody.emit("joinMyPersonalRoom", bob._id);
  await settle();
  await send(ann, bob, "live one");
  await settle();
  const got = (sock) => sock.events.filter((x) => JSON.stringify(x.payload).includes("live one")).length;
  assert.equal(got(e), 0);
  assert.equal(got(nobody), 0);
  assert.ok(a.events.some((x) => x.event === "send_latest_echoLink_message"));
  assert.ok(b.events.some((x) => x.event === "send_latest_echoLink_message"));
});

test("reopening a chat you wrote in doesn't mark your message as read for the other person", async () => {
  await send(ann, bob, "unread please");
  await s.call(ann, "PATCH", `/api/echoLink/messages/${room(ann, bob)}`);
  const latest = async () => (await s.call(bob, "GET", "/api/echoLink/friends/private")).data.myPrivateFriendsWithMessages.find((c) => c._id === ann._id).latestMessage;
  assert.equal((await latest()).receiver.messageStatus, "sent");
  await s.call(bob, "PATCH", `/api/echoLink/messages/${room(ann, bob)}`);
  assert.equal((await latest()).receiver.messageStatus, "read");
});

test("messages are checked: empty, spaces, too long, unknown receiver, yourself", async () => {
  for (const [to, text] of [[bob, "   "], [bob, "x".repeat(56)], [{ _id: "6".repeat(24) }, "hi"], [{ _id: "nope" }, "hi"], [ann, "me"]]) {
    const res = await send(ann, to, text);
    assert.ok(res.status >= 400 && res.status < 500, `${text} → ${res.status}`);
  }
  assert.ok((await send(ann, bob, "नमस्ते 👋 <b>x</b>")).ok);
  assert.equal((await s.call(ann, "POST", "/api/echoLink/messages", { receiver: bob._id, message: "json body" })).ok, true);
});

test("retrying a send with the same clientId saves it once", async () => {
  const clientId = "retry-1";
  await send(ann, bob, "just once", { clientId });
  assert.ok((await send(ann, bob, "just once", { clientId })).ok);
  const { messages } = (await read(ann, room(ann, bob), "?limit=100")).data;
  assert.equal(messages.filter((m) => m.message === "just once").length, 1);
});

test("a bad page or limit doesn't break paging", async () => {
  for (const q of ["?page=0", "?page=-2", "?page=abc&limit=abc", "?limit=-5"]) {
    const res = await read(ann, room(ann, bob), q);
    assert.equal(res.status, 200, q);
    assert.ok(res.data.messages.length > 0, q);
  }
});

test("blocking stops messages, Mumbles, requests and search in both directions", async () => {
  const [x, y] = [await s.register("blocker"), await s.register("blocked")];
  await s.call(x, "PUT", "/api/friends/remove-or-block", { friendId: y._id, block: true });
  assert.equal((await send(y, x, "hey")).status, 403);
  assert.equal((await send(x, y, "hey")).status, 403);
  assert.equal((await s.call(y, "POST", "/api/echoMumble/mumbles", { message: "hey", receiver: x._id })).status, 403);
  assert.equal((await s.call(y, "PATCH", `/api/friends/requests/${x._id}`)).status, 403);
  const found = (await s.call(y, "GET", "/api/user/search/username/blocker")).data.searchedUsersWithFriends;
  assert.equal(found.length, 0);
});

test("searching friends works with no friends and never returns password hashes", async () => {
  const fresh = await s.register("fresh");
  assert.deepEqual((await s.call(fresh, "GET", "/api/echoLink/friends/search/a")).data?.searchedUsers, []);
  const res = await s.call(ann, "GET", "/api/echoLink/friends/search/bob");
  assert.equal(res.data.searchedUsers.length, 1);
  assert.ok(!res.text.includes("password") && !res.text.includes("bob@test.dev"));
});

test("only members can read or post in a group, and only the admin can change members", async () => {
  const g = await makeGroup(ann, [bob]);
  const post = (who) => s.call(who, "POST", "/api/echoLink/groupChat/messages/send", form({ message: "hi group", receiver: g._id }));
  assert.equal((await s.call(eve, "GET", `/api/echoLink/groupChat/${g._id}`)).status, 403);
  assert.equal((await post(eve)).status, 403);
  assert.equal((await s.call(eve, "PATCH", `/api/echoLink/groupChat/${g._id}/members`, [{ id: eve._id }])).status, 403);
  assert.equal((await s.call(bob, "PATCH", `/api/echoLink/groupChat/${g._id}/members`, [{ id: bob._id }])).status, 403);
  assert.ok((await post(bob)).ok);
});

test("posting to a group that doesn't exist creates nothing", async () => {
  const before = await s.db.collection("groupchatrooms").countDocuments();
  const res = await s.call(ann, "POST", "/api/echoLink/groupChat/messages/send", form({ message: "ghost", receiver: "7".repeat(24) }));
  assert.equal(res.status, 404);
  assert.equal(await s.db.collection("groupchatrooms").countDocuments(), before);
});

test("the admin always stays, strangers can't be added, and the admin can't walk out", async () => {
  const g = await makeGroup(ann, [bob], "admins");
  const members = async (list) => s.call(ann, "PATCH", `/api/echoLink/groupChat/${g._id}/members`, list.map((m) => ({ id: m._id })));
  const names = (res) => res.data.newGroupDetails.groupChatRoomMembers.map((m) => m.username).sort();
  assert.deepEqual(names(await members([bob])), ["ann", "bob"]);
  assert.equal((await members([ann, bob, eve])).status, 400);
  assert.equal((await s.call(ann, "PATCH", `/api/echoLink/groupChat/${g._id}/leave`)).status, 400);
});

test("someone removed from a group stops getting its messages", async () => {
  const g = await makeGroup(ann, [bob], "removals");
  const b = await s.socket(bob);
  b.emit("joinGroupChat", g._id);
  await settle();
  await s.call(ann, "PATCH", `/api/echoLink/groupChat/${g._id}/members`, [{ id: ann._id }]);
  await s.call(ann, "POST", "/api/echoLink/groupChat/messages/send", form({ message: "after removal", receiver: g._id }));
  await settle();
  assert.ok(!JSON.stringify(b.events).includes("after removal"));
});

test("a group without a picture or with broken members is a 400", async () => {
  const create = (fields, files) => s.call(ann, "POST", "/api/echoLink/groupChat/create", form(fields, files));
  assert.equal((await create({ groupName: "nopic", groupMembers: JSON.stringify([{ id: bob._id }]) })).status, 400);
  assert.equal((await create({ groupName: "bad", groupMembers: "{oops" }, { groupProfilePicture: png })).status, 400);
});

test("a picture can be sent without text, but nothing at all can't", async () => {
  const group = await makeGroup(ann, [bob], "pictures");
  const shout = (fields, files) => s.call(ann, "POST", "/api/echoShout/messages", form(fields, files));
  const direct = (fields, files) => s.call(ann, "POST", "/api/echoLink/messages", form({ receiver: bob._id, ...fields }, files));
  const toGroup = (fields, files) => s.call(ann, "POST", "/api/echoLink/groupChat/messages/send", form({ receiver: group._id, ...fields }, files));

  for (const post of [direct, toGroup, shout]) {
    assert.equal((await post({ message: "" }, { attachments: png })).status, 202);
    assert.equal((await post({ message: "" })).status, 400);
    assert.equal((await post({ message: "x".repeat(56) }, { attachments: png })).status, 400);
  }
  const saved = [
    (await read(bob, room(ann, bob), "?limit=100")).data.messages.at(-1),
    (await s.call(bob, "GET", `/api/echoLink/groupChat/${group._id}`)).data.groupDetails.messages.at(-1),
    (await s.call(bob, "GET", "/api/echoShout/messages")).data.messages.at(-1),
  ];
  for (const m of saved) {
    assert.equal(m.message, "");
    assert.match(m.attachments[0].url, /^http/);
  }
});
