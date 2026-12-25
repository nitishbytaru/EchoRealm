import mongoose from "mongoose";
import { hash } from "bcrypt";
import { io } from "../../../index.js";
import { User } from "../models/user.model.js";
import {
  deleteFromCloudinary,
  uploadToCloudinary,
} from "../../../config/cloudinary/cloudinary.js";
import { asyncHandler } from "../../../utils/async_handler.js";
import { UserFriend } from "../../user/models/friends.model.js";
import { EchoLink } from "../../echoLink/models/echo_link.model.js";
import { GroupChatRoom } from "../../echoLink/models/group_chat_room.model.js";
import { EchoShout } from "../../echoShout/models/echo_shout.model.js";
import { cookieOptions, sendToken } from "../../../utils/send_token.js";
import { EchoMumble } from "../../echoMumble/models/echo_mumble.model.js";
import {
  cleanEmail,
  cleanPassword,
  cleanUsername,
  escapeRegex,
  HttpError,
  requireId,
} from "../../../utils/validate.js";

const PUBLIC_USER = "_id username avatar isAcceptingMumbles";

export const getMostLikedMumbleWithLikesAndFriends = asyncHandler(
  async (req, res) => {
    const userId = requireId(req.params.userId);
    const receiver = new mongoose.Types.ObjectId(userId);

    const record = await UserFriend.findOne({ userId }).select("friends");

    const [likes] = await EchoMumble.aggregate([
      { $match: { receiver } },
      { $group: { _id: null, total: { $sum: { $size: "$likes" } } } },
    ]);

    // Only pinned Mumbles: the rest of the inbox is private.
    const [mostLiked] = await EchoMumble.aggregate([
      { $match: { receiver, pinned: true } },
      { $addFields: { likeCount: { $size: "$likes" } } },
      { $match: { likeCount: { $gt: 0 } } },
      { $sort: { likeCount: -1 } },
      { $limit: 1 },
      { $project: { message: 1, sender: 1, createdAt: 1, likeCount: 1 } },
    ]);

    res.status(200).json({
      message: "searched user details",
      userRequestedProfileData: {
        mumbleWithHighestLikes: mostLiked || null,
        profileLikes: likes?.total || 0,
        friends: record?.friends.length || 0,
      },
    });
  }
);

export const searchUserById = asyncHandler(async (req, res) => {
  const searchedUser = await User.findById(requireId(req.params.userId)).select(PUBLIC_USER);
  res.status(200).json({ message: "searched user details", searchedUser });
});

export const searchUsers = asyncHandler(async (req, res) => {
  const userId = req.user;
  const username = req.params.username.trim();

  // Hide people I blocked and people who blocked me.
  const mine = await UserFriend.findOne({ userId }).select("blockedUsers");
  const blockedMe = await UserFriend.distinct("userId", { blockedUsers: userId });

  const searchedUsers = await User.find({
    username: { $regex: escapeRegex(username), $options: "i" },
    _id: { $nin: [...(mine?.blockedUsers || []), ...blockedMe, userId] },
  })
    .select(PUBLIC_USER)
    .limit(5);

  const records = await UserFriend.find({ userId: { $in: searchedUsers.map((u) => u._id) } });

  // Say only how each person relates to me, not who else they know.
  const onlyMe = (ids) => ids.filter((id) => id.equals(userId));
  const searchedUsersWithFriends = searchedUsers.map((user) => {
    const record = records.find((r) => r.userId.equals(user._id));
    return {
      user,
      userFriendData: record && {
        _id: record._id,
        userId: record.userId,
        friends: onlyMe(record.friends),
        pendingFriendRequests: onlyMe(record.pendingFriendRequests),
      },
    };
  });

  res.status(200).json({
    message: "results of the searched users",
    searchedUsersWithFriends,
  });
});

export const getUsersWithMumbles = asyncHandler(async (req, res) => {
  const userId = requireId(req.params.userId);

  const user = await User.findById(userId).select("_id username avatar").lean();
  if (!user) throw new HttpError(404, "That person isn't on EchoRealm anymore.");

  const selectedUserProfileMumbles = await EchoMumble.find({ receiver: userId, pinned: true });

  return res.status(200).json({
    message: "Selected User Data Featched Successfully",
    selectedUserProfileDetailsResponse: { ...user, selectedUserProfileMumbles },
  });
});

export const updateCurrUserData = asyncHandler(async (req, res) => {
  const userId = req.user;
  const {
    updatedEmail,
    updatedUsername,
    updatedPassword,
    updatedIsAcceptingMumbles,
    updatedIsAnonymous,
  } = req.body;

  const before = await User.findById(userId);
  const updateFields = {};

  if (updatedEmail) updateFields.email = cleanEmail(updatedEmail);
  // Only check a username that changed, so older names keep working.
  if (updatedUsername && updatedUsername !== before.username) updateFields.username = cleanUsername(updatedUsername);
  if (updatedPassword) updateFields.password = await hash(cleanPassword(updatedPassword), 10);
  if (updatedIsAcceptingMumbles !== undefined) updateFields.isAcceptingMumbles = updatedIsAcceptingMumbles;
  if (updatedIsAnonymous !== undefined) updateFields.isAnonymous = updatedIsAnonymous;

  const taken = [
    updateFields.username && { username: updateFields.username },
    updateFields.email && { email: updateFields.email },
  ].filter(Boolean);
  if (taken.length && (await User.exists({ _id: { $ne: userId }, $or: taken }))) {
    throw new HttpError(409, "That username or email is already taken.");
  }

  const avatarFile = req.files?.avatar?.[0];
  if (avatarFile) {
    const uploaded = await uploadToCloudinary(avatarFile.path);
    updateFields.avatar = { url: uploaded.url, publicId: uploaded.public_id };
  }

  const user = await User.findByIdAndUpdate(userId, { $set: updateFields }, { new: true });

  // The old picture goes only once the new one is saved.
  if (avatarFile) await deleteFromCloudinary(before.avatar?.publicId);

  // Posts and Mumbles store the name, so bring them along.
  if (user.username !== before.username) {
    await EchoShout.updateMany(
      { $or: [{ senderId: userId }, { senderId: null, sender: before.username }] },
      { $set: { sender: user.username, senderId: userId } }
    );
    await EchoMumble.updateMany({ "sender.senderId": userId }, { $set: { "sender.username": user.username } });
  }

  sendToken(res, user, 200, "account updated successfully");
});

export const deleteMyAccount = asyncHandler(async (req, res) => {
  const userId = req.user;
  const user = await User.findById(userId);

  await deleteFromCloudinary(user.avatar?.publicId);

  await EchoMumble.deleteMany({ $or: [{ receiver: userId }, { "sender.senderId": userId }] });
  await EchoMumble.updateMany({ likes: userId }, { $pull: { likes: userId } });
  await EchoShout.deleteMany({ $or: [{ senderId: userId }, { senderId: null, sender: user.username }] });
  await EchoLink.deleteMany({ uniqueChatId: { $regex: userId } });

  // Groups carry on: their next member takes over as admin, and empty ones go.
  await GroupChatRoom.updateMany(
    { $or: [{ groupChatRoomMembers: userId }, { "messages.sender": userId }] },
    { $pull: { groupChatRoomMembers: userId, messages: { sender: userId } } }
  );
  await GroupChatRoom.deleteMany({ admin: userId, groupChatRoomMembers: { $size: 0 } });
  await GroupChatRoom.updateMany({ admin: userId }, [
    { $set: { admin: { $arrayElemAt: ["$groupChatRoomMembers", 0] } } },
  ]);

  await UserFriend.deleteMany({ userId });
  await UserFriend.updateMany(
    { $or: [{ friends: userId }, { pendingFriendRequests: userId }, { blockedUsers: userId }] },
    { $pull: { friends: userId, pendingFriendRequests: userId, blockedUsers: userId } }
  );

  await User.findByIdAndDelete(userId);
  io.in(userId).disconnectSockets();

  res
    .status(200)
    .cookie("echo-token", "", { ...cookieOptions, maxAge: 0 })
    .json({ message: "Your account was deleted." });
});
