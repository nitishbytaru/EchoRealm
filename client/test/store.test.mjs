import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";

const [{ store }, auth, links, mumbles, shouts, users, chats, funcs, api] = await Promise.all(
  ["store/store", "store/slices/auth.slice", "store/slices/echo_link.slice", "store/slices/echo_mumble.slice", "store/slices/echo_shout.slice", "store/slices/user.slice", "lib/chats", "utils/helpers/micro_funcs", "lib/api"].map((p) =>
    import(`@/${p}`).catch((error) => (p.startsWith("lib/") ? {} : Promise.reject(error)))
  )
);
const { dispatch, getState } = store;
const day = (n) => new Date(2026, 0, n).toISOString();
const chat = (id, n, extra) => ({ _id: id, uniqueChatId: `me-${id}`, latestMessage: { _id: `m${n}`, updatedAt: day(n) }, ...extra });
const ids = () => getState().echoLink.myPrivateChatRooms.map((room) => room._id);

beforeEach(() => {
  dispatch(links.setMyPrivateChatRooms([]));
  dispatch(links.setPrivateMessages([]));
  dispatch(mumbles.setMumbles([]));
  dispatch(shouts.setEchoShoutMessages([]));
});

test("a second new group is added, not merged into the first", () => {
  dispatch(links.addToMyPrivateChatRooms({ _id: "g1", groupName: "One", updatedAt: day(1) }));
  dispatch(links.addToMyPrivateChatRooms({ _id: "g2", groupName: "Two", updatedAt: day(2) }));
  assert.deepEqual(ids(), ["g2", "g1"]);
});

test("the chat list sorts newest first, with groups by their own date", () => {
  dispatch(links.setMyPrivateChatRooms([chat("a", 1)]));
  dispatch(links.addToMyPrivateChatRooms({ _id: "g", groupName: "G", updatedAt: day(3) }));
  dispatch(links.addToMyPrivateChatRooms(chat("b", 2)));
  assert.deepEqual(ids(), ["g", "b", "a"]);
  dispatch(links.addToMyPrivateChatRooms(chat("a", 9)));
  assert.deepEqual(ids(), ["a", "g", "b"]);
});

test("a message that arrives twice shows once", () => {
  for (let i = 0; i < 2; i++) {
    dispatch(links.addPrivateMessage({ _id: "m1" }));
    dispatch(shouts.addEchoShoutMessage({ _id: "s1" }));
    dispatch(mumbles.addToMumbles({ _id: "n1" }));
  }
  assert.equal(getState().echoLink.privateMessages.length, 1);
  assert.equal(getState().echoShout.messages.length, 1);
  assert.equal(getState().echoMumble.Mumbles.length, 1);
});

test("a new Mumble goes to the top of the inbox", () => {
  dispatch(mumbles.setMumbles([{ _id: "old" }]));
  dispatch(mumbles.addToMumbles({ _id: "new" }));
  assert.deepEqual(getState().echoMumble.Mumbles.map((m) => m._id), ["new", "old"]);
});

test("sending a request to someone with no friend record yet doesn't crash", () => {
  dispatch(users.setResultOfSearchedUsers([{ user: { _id: "u1" }, userFriendData: null }]));
  dispatch(users.updateResultOfSearchedUsers({ userId: "u1", pendingFriendRequests: ["me"] }));
  assert.deepEqual(getState().user.resultOfSearchedUsers[0].userFriendData.pendingFriendRequests, ["me"]);
});

test("logging out leaves none of the person's data, but keeps the device's theme", () => {
  dispatch(auth.setUser({ _id: "me" }));
  dispatch(links.setMyPrivateChatRooms([chat("a", 1)]));
  dispatch(mumbles.setMumbles([{ _id: "n1" }]));
  const { isDarkMode } = getState().auth;
  dispatch(auth.resetSession());
  const state = getState();
  assert.equal(state.auth.user, null);
  assert.equal(state.auth.isDarkMode, isDarkMode);
  assert.deepEqual([state.echoLink.myPrivateChatRooms, state.echoMumble.Mumbles, state.user.myFriendRequests], [[], [], []]);
});

test("only an unopened message from the other person counts as unread", () => {
  const room = (sender, messageStatus) => ({ latestMessage: { sender, receiver: { messageStatus } } });
  assert.equal(chats.isUnreadRoom(room("them", "sent"), "me"), true);
  assert.equal(chats.isUnreadRoom(room("them", "read"), "me"), false);
  assert.equal(chats.isUnreadRoom(room("me", "sent"), "me"), false);
  assert.equal(chats.isUnreadRoom({ _id: "g", groupName: "G" }, "me"), false);
});

test("Enter sends, but not while confirming a word on a Japanese, Chinese or Korean keyboard", () => {
  let sent = 0;
  const press = (isComposing) => funcs.handleKeyPress({ key: "Enter", shiftKey: false, preventDefault() {}, nativeEvent: { isComposing } }, () => sent++);
  press(true);
  assert.equal(sent, 0);
  press(false);
  assert.equal(sent, 1);
});

test("people see the server's reason, never a server crash message", () => {
  const failure = (status, message) => Object.assign(new Error(), { isAxiosError: true, response: { status, data: { message } } });
  assert.equal(api.errorMessage(failure(409, "Taken."), "Sorry"), "Taken.");
  assert.equal(api.errorMessage(failure(500, "E11000 dup key"), "Sorry"), "Sorry");
  assert.equal(api.errorMessage(new Error("Network Error"), "Sorry"), "Sorry");
});

test("reconnecting adds what was missed and keeps the older messages you were reading", () => {
  const at = (n) => ({ _id: `m${n}`, createdAt: day(n) });
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => at(from + i));
  const names = (list) => list.map((m) => m._id);

  dispatch(links.setPrivateMessages([...range(1, 6), at(9)])); // m9 was sent right after reconnecting
  dispatch(links.setPaginationDetails({ roomId: "r", hasMoreMessages: false, currentPage: 3 }));
  dispatch(links.refreshPrivateMessages({ roomId: "r", messages: range(5, 9), hasMoreMessages: true }));
  assert.deepEqual(names(getState().echoLink.privateMessages), names(range(1, 9)));
  assert.deepEqual(getState().echoLink.pagination.r, { hasMoreMessages: false, currentPage: 3 });

  dispatch(shouts.setEchoShoutMessages(range(1, 6)));
  dispatch(shouts.refreshEchoShoutMessages({ messages: range(5, 8), hasMoreMessages: true }));
  assert.deepEqual(names(getState().echoShout.messages), names(range(1, 8)));
});

test("reconnecting starts fresh if the chat was cleared or too much was missed", () => {
  dispatch(links.setPrivateMessages([{ _id: "old", createdAt: day(1) }]));
  dispatch(links.refreshPrivateMessages({ roomId: "r", messages: [{ _id: "new", createdAt: day(5) }], hasMoreMessages: true }));
  assert.deepEqual(getState().echoLink.privateMessages.map((m) => m._id), ["new"]);
  assert.deepEqual(getState().echoLink.pagination.r, { hasMoreMessages: true, currentPage: 1 });
  dispatch(links.refreshPrivateMessages({ roomId: "r", messages: [], hasMoreMessages: false }));
  assert.deepEqual(getState().echoLink.privateMessages, []);
});

test("clearing a chat empties its preview, and never lists someone you haven't messaged", () => {
  dispatch(links.setMyPrivateChatRooms([chat("a", 1, { username: "ann" })]));
  dispatch(links.clearRoomPreview("a"));
  dispatch(links.clearRoomPreview("stranger"));
  const rooms = getState().echoLink.myPrivateChatRooms;
  assert.deepEqual(rooms.map((r) => [r.username, r.latestMessage]), [["ann", null]]);
});
