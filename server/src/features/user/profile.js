import mongoose from "mongoose";
import { User } from "./models/user.model.js";
import { UserFriend } from "./models/friends.model.js";
import { EchoMumble } from "../echoMumble/models/echo_mumble.model.js";

/** What anyone signed in may see about a person. Used by both the REST and GraphQL profile routes. */

export const findPerson = (userId) => User.findById(userId).select("_id username avatar").lean();

export const findPinnedMumbles = (userId) => EchoMumble.find({ receiver: userId, pinned: true }).lean();

export const countLikes = async (userId) => {
  const [likes] = await EchoMumble.aggregate([
    { $match: { receiver: new mongoose.Types.ObjectId(String(userId)) } },
    { $group: { _id: null, total: { $sum: { $size: "$likes" } } } },
  ]);
  return likes?.total || 0;
};

/** Only from pinned Mumbles: the rest of the inbox is private. */
export const findMostLoved = async (userId) => {
  const [mostLoved] = await EchoMumble.aggregate([
    { $match: { receiver: new mongoose.Types.ObjectId(String(userId)), pinned: true } },
    { $addFields: { likeCount: { $size: "$likes" } } },
    { $match: { likeCount: { $gt: 0 } } },
    { $sort: { likeCount: -1 } },
    { $limit: 1 },
    { $project: { message: 1, sender: 1, createdAt: 1, likeCount: 1 } },
  ]);
  return mostLoved || null;
};

export const countFriends = async (userId) => {
  const record = await UserFriend.findOne({ userId }).select("friends").lean();
  return record?.friends.length || 0;
};

/** How I relate to this person: FRIEND, REQUESTED (I asked, they haven't answered) or NONE. */
export const relationshipWith = async (userId, me) => {
  if (await UserFriend.exists({ userId, friends: me })) return "FRIEND";
  return (await UserFriend.exists({ userId, pendingFriendRequests: me })) ? "REQUESTED" : "NONE";
};
