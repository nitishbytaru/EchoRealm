import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./helpers.js";

let s, ann, bob, eve;
before(async () => {
  s = await startServer("graphql");
  [ann, bob, eve] = [await s.register("ann"), await s.register("bob"), await s.register("eve")];
});
after(() => s.stop());

const ask = (who, query, variables) => s.call(who, "POST", "/api/graphql", { query, variables });
const profile = async (who, id, fields) => {
  const res = await ask(who, `query ($id: ID!) { profile(id: $id) { ${fields} } }`, { id });
  assert.equal(res.status, 200, res.text);
  return res.data.data.profile;
};

test("a profile shows pinned Mumbles, likes and friends, but nothing private", async () => {
  await s.befriend(ann, bob);
  for (const message of ["secret", "pinned"]) await s.call(bob, "POST", "/api/echoMumble/mumbles", { message, receiver: ann._id });
  await s.db.collection("echomumbles").updateOne({ message: "pinned" }, { $set: { pinned: true, likes: [s.db.base.Types.ObjectId.createFromHexString(bob._id)] } });
  await s.db.collection("echomumbles").updateOne({ message: "secret" }, { $set: { likes: [bob, eve].map((u) => s.db.base.Types.ObjectId.createFromHexString(u._id)) } });

  const seen = await profile(eve, ann._id, "_id username friendCount likeCount pinnedMumbles { message likes createdAt sender { senderId username } } mostLoved { message likeCount }");
  assert.equal(seen._id, ann._id);
  assert.equal(seen.friendCount, 1);
  assert.equal(seen.likeCount, 3);
  assert.deepEqual(seen.pinnedMumbles.map((m) => [m.message, m.likes, m.sender]), [["pinned", [bob._id], { senderId: bob._id, username: "bob" }]]);
  assert.ok(!isNaN(new Date(seen.pinnedMumbles[0].createdAt)));
  assert.deepEqual(seen.mostLoved, { message: "pinned", likeCount: 1 });
  for (const field of ["email", "password"]) assert.equal((await ask(eve, `{ profile(id: "${ann._id}") { ${field} } }`)).status, 400);
});

test("the relationship is mine, including a request I already sent", async () => {
  assert.equal((await profile(bob, ann._id, "relationship")).relationship, "FRIEND");
  assert.equal((await profile(eve, ann._id, "relationship")).relationship, "NONE");
  await s.call(eve, "PATCH", `/api/friends/requests/${ann._id}`);
  assert.equal((await profile(eve, ann._id, "relationship")).relationship, "REQUESTED");
  assert.equal((await profile(ann, eve._id, "relationship")).relationship, "NONE");
});

test("an unknown person is null, and bad requests are refused", async () => {
  assert.equal(await profile(eve, "0123456789abcdef01234567", "username"), null);
  assert.equal(await profile(eve, "nonsense", "username"), null);
  assert.equal((await ask(null, "{ __typename }")).status, 401);
  for (const query of [undefined, "{", "mutation { x }", "query ($id: ID!) { profile(id: $id) { _id } }"]) {
    const res = await ask(eve, query);
    assert.equal(res.status, 400, String(query));
    assert.ok(res.data.message);
  }
  const many = Array.from({ length: 50 }, (_, i) => `p${i}: profile(id: "${ann._id}") { likeCount }`).join(" ");
  assert.equal((await ask(eve, `{ ${many} }`)).status, 400);
});
