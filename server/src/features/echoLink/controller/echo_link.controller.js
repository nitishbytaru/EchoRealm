import mongoose from "mongoose";
import { io } from "../../../index.js";
import { User } from "../../user/models/user.model.js";
import { EchoLink } from "../models/echo_link.model.js";
import { isBlockedBetween, UserFriend } from "../../user/models/friends.model.js";
import { asyncHandler } from "../../../utils/async_handler.js";
import { uploadToCloudinary } from "../../../config/cloudinary/cloudinary.js";
import { GroupChatRoom } from "../models/group_chat_room.model.js";
import {
  cleanClientId,
  cleanMessage,
  escapeRegex,
  HttpError,
  isId,
  paging,
  parseJson,
  requireId,
} from "../../../utils/validate.js";

const PERSON = "_id username avatar";

/** A private chat's ID is its two user IDs, so only those two may use it. */
const requireMyRoom = (req) => {
  const { roomId } = req.params;
  const ids = roomId.split("-");
  if (ids.length !== 2 || !ids.every(isId)) throw new HttpError(400, "That chat link isn't valid.");
  if (!ids.includes(req.user)) throw new HttpError(403, "You're not part of this chat.");
  return roomId;
};

const requireMyGroup = async (groupId, userId) => {
  const group = await GroupChatRoom.findById(requireId(groupId)).select("groupChatRoomMembers admin");
  if (!group) throw new HttpError(404, "That group doesn't exist anymore.");
  if (!group.groupChatRoomMembers.some((id) => id.equals(userId))) {
    throw new HttpError(403, "You're not in this group.");
  }
  return group;
};

const withPeople = (query) => query.populate("groupChatRoomMembers", "username").populate("admin", "username");

/** The message to store, once its text and picture have been checked and uploaded. */
const buildMessage = async (req) => {
  const file = req.files?.attachments?.[0];
  const message = cleanMessage(req.body.message, file);
  const attachment = file && (await uploadToCloudinary(file.path));
  return {
    // Set here so the copy in latestMessage and the one in the list agree.
    _id: new mongoose.Types.ObjectId(),
    message,
    clientId: cleanClientId(req.body.clientId),
    receiver: { receiverId: req.body.receiver, messageStatus: "sent" },
    sender: req.user,
    attachments: attachment ? [{ url: attachment.url, publicId: attachment.public_id }] : [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
};

/** An earlier try of this same send, if it was saved. */
const findSaved = async (Model, filter, req) => {
  const clientId = cleanClientId(req.body.clientId);
  if (!clientId) return null;
  const doc = await Model.findOne(
    { ...filter, messages: { $elemMatch: { clientId, sender: req.user } } },
    { "messages.$": 1 }
  );
  return doc?.messages[0] ?? null;
};

export const sendEchoLinkMessage = asyncHandler(async (req, res) => {
  const { receiver } = req.body;
  const sender = req.user;
  cleanMessage(req.body.message, req.files?.attachments?.[0]);
  requireId(receiver, "could not send the message");
  if (receiver === sender) throw new HttpError(400, "You can't message yourself.");

  const [receiverData, senderData] = await Promise.all([
    User.findById(receiver).select(PERSON).lean(),
    User.findById(sender).select(PERSON).lean(),
  ]);
  if (!receiverData) throw new HttpError(404, "That person isn't on EchoRealm anymore.");
  if (await isBlockedBetween(sender, receiver)) throw new HttpError(403, "You can't message this person.");

  const uniqueChatId = [sender, receiver].sort().join("-");
  const saved = await findSaved(EchoLink, { uniqueChatId }, req);
  const latestMessage = saved || (await buildMessage(req));

  if (!saved) {
    await EchoLink.updateOne(
      { uniqueChatId },
      { $push: { messages: latestMessage }, $set: { latestMessage } },
      { upsert: true }
    );
    // Each person gets the other's details, as their chat list shows them.
    io.to(receiver).emit("send_latest_echoLink_message", { ...senderData, latestMessage, uniqueChatId });
    io.to(receiver).emit("new_privte_message_received", { ...senderData, latestMessage, uniqueChatId });
    io.to(sender).emit("send_latest_echoLink_message", { ...receiverData, latestMessage, uniqueChatId });
  }

  return res.status(202).json({
    message: "message sent succesfully",
    receiverData: { ...receiverData, latestMessage, uniqueChatId },
  });
});

export const getMyPrivateFriends = asyncHandler(async (req, res) => {
  const userId = req.user;

  const record = await UserFriend.findOne({ userId }).select("blockedUsers");
  const blocked = (record?.blockedUsers || []).map(String);

  // The list needs people and names, not every group message.
  const groupChats = await withPeople(GroupChatRoom.find({ groupChatRoomMembers: userId }).select("-messages"));

  const rooms = await EchoLink.find({ uniqueChatId: { $regex: userId } }, { uniqueChatId: 1, messages: { $slice: -1 } });
  const latestByFriend = new Map(
    rooms.map((r) => [r.uniqueChatId.split("-").find((id) => id !== userId), { uniqueChatId: r.uniqueChatId, latestMessage: r.messages[0] || null }])
  );

  const people = await User.find({ _id: { $in: [...latestByFriend.keys()].filter((id) => isId(id) && !blocked.includes(id)) } })
    .select("_id username avatar updatedAt")
    .lean();

  return res.status(200).json({
    message: "Fetched your friends",
    myPrivateFriendsWithMessages: [...people.map((p) => ({ ...p, ...latestByFriend.get(String(p._id)) })), ...groupChats],
  });
});

export const markLatestMessageAsRead = asyncHandler(async (req, res) => {
  const uniqueChatId = requireMyRoom(req);

  // Only what was sent to me: opening a chat mustn't mark my own messages as read by them.
  await EchoLink.updateOne(
    { uniqueChatId },
    { $set: { "messages.$[toMe].receiver.messageStatus": "read" } },
    { arrayFilters: [{ "toMe.receiver.receiverId": new mongoose.Types.ObjectId(req.user) }] }
  );
  await EchoLink.updateOne(
    { uniqueChatId, "latestMessage.receiver.receiverId": req.user },
    { $set: { "latestMessage.receiver.messageStatus": "read" } }
  );

  res.status(200).json({ message: "Latest message status updated to 'read' successfully" });
});

export const searchEchoLinkFriends = asyncHandler(async (req, res) => {
  const record = await UserFriend.findOne({ userId: req.user }).select("friends");

  const searchedUsers = await User.find({
    username: { $regex: escapeRegex(req.params.roomId.trim()), $options: "i" },
    _id: { $in: record?.friends || [] },
  })
    .select(PERSON)
    .limit(5);

  res.status(200).json({ searchedUsers });
});

export const getPrivateMessages = asyncHandler(async (req, res) => {
  const { page, limit } = paging(req.query);
  const chat = await EchoLink.findOne({ uniqueChatId: requireMyRoom(req) });

  const all = chat?.messages || [];
  const startIndex = Math.max(all.length - page * limit, 0);
  const endIndex = Math.max(all.length - (page - 1) * limit, 0);

  res.status(200).json({
    message: "Messages retrieved successfully",
    messages: all.slice(startIndex, endIndex),
    totalMessages: all.length,
    currentPage: page,
    hasMoreMessages: startIndex > 0,
  });
});

export const deleteAllMyChatRooms = asyncHandler(async (req, res) => {
  await EchoLink.deleteMany({ uniqueChatId: { $regex: req.user } });
  return res.status(200).json({ message: "Deleted all your chats" });
});

export const deleteChat = asyncHandler(async (req, res) => {
  await EchoLink.updateOne({ uniqueChatId: requireMyRoom(req) }, { $set: { messages: [] }, $unset: { latestMessage: 1 } });
  res.status(200).json({ message: "cleared the all messages" });
});

export const deleteChatRoom = asyncHandler(async (req, res) => {
  await EchoLink.deleteOne({ uniqueChatId: requireMyRoom(req) });
  res.status(200).json({ message: "Deleted the chat room" });
});

//groupchat controllers

/** Member IDs from the client. Anyone not in `already` must be a friend of the admin. */
const cleanMembers = async (list, adminId, already = []) => {
  const ids = Array.isArray(list) ? list.map((m) => m?._id || m?.id) : [null];
  if (!ids.every(isId)) throw new HttpError(400, "Those group members aren't valid.");

  const current = already.map(String);
  const added = ids.filter((id) => id !== adminId && !current.includes(id));
  const record = await UserFriend.findOne({ userId: adminId }).select("friends");
  const friends = (record?.friends || []).map(String);
  if (!added.every((id) => friends.includes(id))) throw new HttpError(400, "You can only add your friends to a group.");

  return [...new Set([...ids, adminId])]; // the admin always stays
};

export const createNewGroupChat = asyncHandler(async (req, res) => {
  const groupName = typeof req.body.groupName === "string" ? req.body.groupName.trim() : "";
  if (!groupName) throw new HttpError(400, "Give your group a name.");
  if (groupName.length > 50) throw new HttpError(400, "Group names can be up to 50 characters.");

  const members = await cleanMembers(parseJson(req.body.groupMembers, "Those group members aren't valid."), req.user);
  if (members.length < 2) throw new HttpError(400, "Add at least one friend to your group.");

  const picture = req.files?.groupProfilePicture?.[0];
  if (!picture) throw new HttpError(400, "Add a picture for your group.");
  const avatar = await uploadToCloudinary(picture.path);

  const newGroup = await GroupChatRoom.create({
    groupProfile: { url: avatar.url, publicId: avatar.public_id },
    groupName,
    groupChatRoomMembers: members,
    admin: req.user,
  });

  res.status(201).json({
    message: "New group created successfully",
    newGroupDetails: await withPeople(GroupChatRoom.findById(newGroup._id)),
  });
});

export const getGroupChatDetails = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  await requireMyGroup(groupId, req.user);
  res.status(200).json({
    message: "group details sent",
    groupDetails: await withPeople(GroupChatRoom.findById(groupId)),
  });
});

export const sendGroupChatMessage = asyncHandler(async (req, res) => {
  const { receiver } = req.body;
  cleanMessage(req.body.message, req.files?.attachments?.[0]);
  const group = await requireMyGroup(receiver, req.user);

  const saved = await findSaved(GroupChatRoom, { _id: receiver }, req);
  const latestMessage = saved || (await buildMessage(req));

  if (!saved) {
    await GroupChatRoom.updateOne({ _id: receiver }, { $push: { messages: latestMessage } });
    // To each current member, so people who left or were removed get nothing.
    io.to(group.groupChatRoomMembers.map(String)).emit("new_groupChat_Message", latestMessage);
  }

  return res
    .status(202)
    .json({ message: "message sent succesfully", latestMessage });
});

export const leaveGroupChat = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const group = await requireMyGroup(groupId, req.user);
  if (group.admin?.equals(req.user)) throw new HttpError(400, "The group's admin can't leave it.");

  await GroupChatRoom.updateOne({ _id: groupId }, { $pull: { groupChatRoomMembers: req.user } });
  res.status(200).json({ message: "Left room successfully" });
});

export const updateMembersInGroup = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const group = await requireMyGroup(groupId, req.user);
  if (!group.admin?.equals(req.user)) throw new HttpError(403, "Only the group's admin can change its members.");

  const members = await cleanMembers(req.body, req.user, group.groupChatRoomMembers);
  const newGroupDetails = await withPeople(
    GroupChatRoom.findByIdAndUpdate(groupId, { groupChatRoomMembers: members }, { new: true }).select("-messages")
  );

  res.status(200).json({ message: "Group members updated", newGroupDetails });
});
