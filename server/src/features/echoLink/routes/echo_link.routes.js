import { Router } from "express";
import { uploadImages } from "../../../middleware/multer.middleware.js";
import { isAuthenticated } from "../../../middleware/auth.middleware.js";
import {
  getMyPrivateFriends,
  getPrivateMessages,
  sendEchoLinkMessage,
  markLatestMessageAsRead,
  deleteAllMyChatRooms,
  deleteChat,
  deleteChatRoom,
  searchEchoLinkFriends,
  createNewGroupChat,
  getGroupChatDetails,
  sendGroupChatMessage,
  leaveGroupChat,
  updateMembersInGroup,
} from "../controller/echo_link.controller.js";

const router = Router();

router.use(isAuthenticated);
//protected routes
router
  .route("/messages")
  .post(
    uploadImages("attachments"),
    sendEchoLinkMessage
  );
router.route("/messages/:roomId").get(getPrivateMessages);
router.route("/messages/:roomId").patch(markLatestMessageAsRead);
router.route("/friends/private").get(getMyPrivateFriends);
router.route("/friends/search/:roomId").get(searchEchoLinkFriends);
router.route("/chatRooms").delete(deleteAllMyChatRooms);
router.route("/chats/:roomId").delete(deleteChat);
router.route("/chatRoom/:roomId").delete(deleteChatRoom);

//groupchats
router
  .route("/groupChat/create")
  .post(
    uploadImages("groupProfilePicture"),
    createNewGroupChat
  );
router
  .route("/groupChat/messages/send")
  .post(
    uploadImages("attachments"),
    sendGroupChatMessage
  );
router.route("/groupChat/:groupId").get(getGroupChatDetails);
router.route("/groupChat/:groupId/leave").patch(leaveGroupChat);
router.route("/groupChat/:groupId/members").patch(updateMembersInGroup);

export default router;
