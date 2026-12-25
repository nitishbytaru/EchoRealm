import { io } from "../../../index.js";
import { EchoMumble } from "../models/echo_mumble.model.js";
import { isBlockedBetween, UserFriend } from "../../user/models/friends.model.js";
import { User } from "../../user/models/user.model.js";
import { asyncHandler } from "../../../utils/async_handler.js";
import { cleanClientId, cleanMessage, HttpError, requireId } from "../../../utils/validate.js";

const MAX_PINNED = 4;
const notFound = () => new HttpError(404, "That Mumble isn't there anymore.");

export const getMumbles = asyncHandler(async (req, res) => {
  const record = await UserFriend.findOne({ userId: req.user }).select("blockedUsers");

  const mumbles = await EchoMumble.find({
    receiver: req.user,
    "sender.senderId": { $nin: record?.blockedUsers || [] },
  }).sort({ createdAt: -1 });

  res.status(200).json({ mumbles });
});

export const pinMumble = asyncHandler(async (req, res) => {
  const mine = { _id: requireId(req.params.mumbleId), receiver: req.user };

  const mumble = await EchoMumble.findOne(mine);
  if (!mumble) throw notFound();

  const pinned = !mumble.pinned;
  if (pinned && (await EchoMumble.countDocuments({ receiver: req.user, pinned: true })) >= MAX_PINNED) {
    throw new HttpError(400, "Maximum number of pinned Mumbles reached.");
  }

  const updatedMumble = await EchoMumble.findOneAndUpdate(mine, { pinned }, { new: true });

  return res.status(200).json({
    message: `Mumble has been successfully ${pinned ? "pinned" : "unpinned"}.`,
    updatedMumble,
  });
});

export const likeThisMumble = asyncHandler(async (req, res) => {
  // Others can only see, and so like, pinned Mumbles.
  const visible = { _id: requireId(req.params.mumbleId), $or: [{ pinned: true }, { receiver: req.user }] };

  const mumble = await EchoMumble.findOne(visible);
  if (!mumble) throw notFound();

  const updatedMumble = await EchoMumble.findOneAndUpdate(
    visible,
    mumble.likes.some((id) => id.equals(req.user)) ? { $pull: { likes: req.user } } : { $addToSet: { likes: req.user } },
    { new: true }
  );

  res.status(200).json({ message: "updated likes for this Mumble", updatedMumble });
});

export const sendMumble = asyncHandler(async (req, res) => {
  const { receiver, isAnonymous } = req.body;
  const message = cleanMessage(req.body.message);
  const clientId = cleanClientId(req.body.clientId);
  requireId(receiver, "Pick someone to send it to.");
  if (receiver === req.user) throw new HttpError(400, "You can't send yourself a Mumble.");

  const saved = clientId && (await EchoMumble.findOne({ clientId, receiver }));
  if (saved) return res.status(200).json({ message: "Mumble sent successfully", Mumble: saved });

  const receiverDoc = await User.findById(receiver).select("isAcceptingMumbles");
  if (!receiverDoc) throw new HttpError(404, "That person isn't on EchoRealm anymore.");
  if (!receiverDoc.isAcceptingMumbles || (await isBlockedBetween(req.user, receiver))) {
    throw new HttpError(403, "They aren't taking Mumbles right now.");
  }

  const senderDoc = await User.findById(req.user).select("username isAnonymous");
  const sendAnonymously = typeof isAnonymous === "boolean" ? isAnonymous : senderDoc.isAnonymous;

  const Mumble = await EchoMumble.create({
    sender: sendAnonymously
      ? { senderId: null, username: "anonymous" }
      : { senderId: req.user, username: senderDoc.username },
    message,
    receiver,
    clientId,
  });

  io.to(receiver).emit("New_mumble_sent", Mumble);

  res.status(200).json({ message: "Mumble sent successfully", Mumble });
});

export const setMumblesAsRead = asyncHandler(async (req, res) => {
  await EchoMumble.updateMany({ receiver: req.user }, { $set: { mumbleStatus: "read" } });
  res.status(200).json({ message: "all new mumbels read" });
});

export const deleteMumble = asyncHandler(async (req, res) => {
  const deleted = await EchoMumble.findOneAndDelete({ _id: requireId(req.params.mumbleId), receiver: req.user });
  if (!deleted) throw notFound();
  res.status(200).json({ message: "Mumble is deleted successfully" });
});

export const deleteRecievedMumbles = asyncHandler(async (req, res) => {
  await EchoMumble.deleteMany({ receiver: req.user });
  res.status(200).json({ message: "Deleted all recieved Mumbles" });
});

export const deleteSentMumbles = asyncHandler(async (req, res) => {
  await EchoMumble.deleteMany({ "sender.senderId": req.user });
  res.status(200).json({ message: "Deleted all sent Mumbles" });
});
