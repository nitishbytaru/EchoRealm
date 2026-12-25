import { io } from "../../../index.js";
import { isBlockedBetween, UserFriend } from "../models/friends.model.js";
import { User } from "../models/user.model.js";
import { asyncHandler } from "../../../utils/async_handler.js";
import { HttpError, requireId } from "../../../utils/validate.js";

const PERSON = "username _id avatar";

export const sendFriendRequest = asyncHandler(async (req, res) => {
  const targetId = requireId(req.params.senderId);
  const userId = req.user;

  if (targetId === userId) throw new HttpError(400, "You can't add yourself.");
  if (!(await User.exists({ _id: targetId }))) throw new HttpError(404, "That person isn't on EchoRealm anymore.");
  if (await isBlockedBetween(userId, targetId)) throw new HttpError(403, "You can't add this person.");
  if (await UserFriend.exists({ userId, friends: targetId })) throw new HttpError(409, "You're already friends.");

  const alreadyRequested = await UserFriend.exists({ userId: targetId, pendingFriendRequests: userId });

  const target = await UserFriend.findOneAndUpdate(
    { userId: targetId },
    { $addToSet: { pendingFriendRequests: userId } },
    { new: true, upsert: true }
  ).populate("pendingFriendRequests", PERSON);

  if (!alreadyRequested) io.to(targetId).emit("friendRequestReceived", target.pendingFriendRequests);

  res.status(200).json({
    message: alreadyRequested ? "Friend request already sent." : "Friend request sent successfully",
    // Only what concerns the sender, not the other person's friends or blocks.
    myFriendRequests: { _id: target._id, userId: targetId, friends: [], pendingFriendRequests: [userId] },
  });
});

export const getMyFriendRequests = asyncHandler(async (req, res) => {
  const currUser = await UserFriend.findOne({ userId: req.user }).populate("pendingFriendRequests", PERSON);

  res.status(200).json({
    message: "fetched your friend requests",
    myFriendRequests: currUser?.pendingFriendRequests || [],
  });
});

export const getMyFriendList = asyncHandler(async (req, res) => {
  const record = await UserFriend.findOne({ userId: req.user }).populate("friends", PERSON);

  res.status(200).json({
    message: "fetched your friends",
    myFriendList: record || { friends: [] },
  });
});

export const getBlockedUsers = asyncHandler(async (req, res) => {
  const record = await UserFriend.findOne({ userId: req.user }).populate("blockedUsers", PERSON);

  res.status(200).json({
    message: "Blocked users retrieved successfully",
    blockedUsers: record?.blockedUsers || [],
  });
});

export const unBlockUser = asyncHandler(async (req, res) => {
  const blockedId = requireId(req.params.userId);
  await UserFriend.updateOne({ userId: req.user }, { $pull: { blockedUsers: blockedId } });
  return res.status(200).json({ message: "User unblocked successfully" });
});

export const handleFriendRequest = asyncHandler(async (req, res) => {
  const { requestedUserId, willAccepct } = req.body;
  const userId = req.user;
  requireId(requestedUserId, "Requested user ID is required.");

  // Taking the request off the list and checking it was there is one step,
  // so nobody can be added without having asked.
  const mine = await UserFriend.findOneAndUpdate(
    { userId, pendingFriendRequests: requestedUserId },
    { $pull: { pendingFriendRequests: requestedUserId } },
    { new: true }
  ).populate("pendingFriendRequests", PERSON);

  if (!mine) throw new HttpError(404, "That request isn't there anymore.");

  if (willAccepct) {
    await UserFriend.updateOne({ userId }, { $addToSet: { friends: requestedUserId } });
    // They may have a request from me too; it's settled now.
    await UserFriend.updateOne(
      { userId: requestedUserId },
      { $addToSet: { friends: userId }, $pull: { pendingFriendRequests: userId } },
      { upsert: true }
    );
  }

  res.status(200).json({
    message: `Friend request ${willAccepct ? "accepted" : "rejected"}.`,
    updatedMyFriendRequests: mine.pendingFriendRequests,
  });
});

export const removeOrBlockMyFriend = asyncHandler(async (req, res) => {
  const { friendId, block = false } = req.body;
  const userId = req.user;
  requireId(friendId);
  if (friendId === userId) throw new HttpError(400, "You can't do that to yourself.");

  const drop = (id) => ({ $pull: { friends: id, ...(block ? { pendingFriendRequests: id } : {}) } });

  await UserFriend.updateOne(
    { userId },
    { ...drop(friendId), ...(block ? { $addToSet: { blockedUsers: friendId } } : {}) },
    { upsert: Boolean(block) }
  );
  await UserFriend.updateOne({ userId: friendId }, drop(userId));

  res.status(200).json({ message: `Friend ${block ? "blocked" : "removed"}` });
});
