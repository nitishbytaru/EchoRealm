import { Router } from "express";
import {
  getMessages,
  sendMessage,
  deleteMyMessagesInEchoShout,
} from "../controller/echo_shout.controller.js";
import { isAuthenticated } from "../../../middleware/auth.middleware.js";
import { uploadImages } from "../../../middleware/multer.middleware.js";

const router = Router();

router.use(isAuthenticated);
//protected routes
router.route("/messages").get(getMessages);
router.route("/messages").post(
  uploadImages("attachments"),
  sendMessage
);
router.route("/messages").delete(deleteMyMessagesInEchoShout);

export default router;
