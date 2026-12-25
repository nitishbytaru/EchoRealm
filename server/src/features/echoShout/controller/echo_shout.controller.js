import { io } from "../../../index.js";
import { EchoShout } from "../models/echo_shout.model.js";
import { User } from "../../user/models/user.model.js";
import { asyncHandler } from "../../../utils/async_handler.js";
import { uploadToCloudinary } from "../../../config/cloudinary/cloudinary.js";
import { cleanClientId, cleanMessage, HttpError, isId, paging, parseJson } from "../../../utils/validate.js";

export const getMessages = asyncHandler(async (req, res) => {
  const { page, limit } = paging(req.query);

  const totalMessages = await EchoShout.countDocuments();
  const newestFirst = await EchoShout.find()
    .sort({ _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate("mentions", "username");

  res.status(200).json({
    message: "Messages retrieved successfully",
    messages: newestFirst.reverse(),
    totalMessages,
    currentPage: page,
    hasMoreMessages: page * limit < totalMessages,
  });
});

const mentionIds = (text) => {
  if (!text) return [];
  const list = parseJson(text, "Those mentions aren't valid.");
  const ids = Array.isArray(list) ? list.map((m) => m?._id ?? m) : [null];
  if (!ids.every(isId)) throw new HttpError(400, "Those mentions aren't valid.");
  return [...new Set(ids)];
};

export const sendMessage = asyncHandler(async (req, res) => {
  const file = req.files?.attachments?.[0];
  const message = cleanMessage(req.body.message, file);
  const mentions = mentionIds(req.body.mentions);
  const clientId = cleanClientId(req.body.clientId);

  const user = await User.findById(req.user).select("username isAnonymous");
  const sender = user.isAnonymous ? "anonymous" : user.username;

  const saved = clientId && (await EchoShout.findOne({ clientId, sender }).populate("mentions", "username"));
  if (saved) return res.status(200).json({ message: "message sent succesfully", latestEchoShoutMessage: saved });

  const attachment = file && (await uploadToCloudinary(file.path));

  const latestEchoShoutMessage = await EchoShout.create({
    message,
    mentions,
    clientId,
    attachments: attachment ? [{ url: attachment.url, publicId: attachment.public_id }] : [],
    sender,
    senderId: user.isAnonymous ? null : user._id,
  });
  await latestEchoShoutMessage.populate("mentions", "username");

  io.emit("send_latest_echoShout_message", latestEchoShoutMessage);

  return res
    .status(202)
    .json({ message: "message sent succesfully", latestEchoShoutMessage });
});

export const deleteMyMessagesInEchoShout = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user).select("username");
  // Older posts have only the username.
  await EchoShout.deleteMany({ $or: [{ senderId: req.user }, { senderId: null, sender: user.username }] });
  res.status(200).json({ message: "all messages form you are deleted" });
});
