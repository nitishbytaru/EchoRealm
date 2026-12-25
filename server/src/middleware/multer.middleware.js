import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import multer from "multer";
import { HttpError } from "../utils/validate.js";

const storage = multer.diskStorage({
  destination: "./public/temp",
  // A random name: two people can upload "image.jpg" at the same moment.
  filename: (req, file, cb) => cb(null, randomUUID()),
});

const multerUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    file.mimetype.startsWith("image/") ? cb(null, true) : cb(new HttpError(400, "Only images can be uploaded.")),
});

/** Accepts one image per named field, and removes the temp files once the response is done. */
export const uploadImages = (name) => {
  const handler = multerUpload.fields([{ name, maxCount: 1 }]);
  return (req, res, next) => {
    res.on("close", () => {
      Object.values(req.files || {}).flat().forEach((file) => rm(file.path, { force: true }).catch(() => {}));
    });
    handler(req, res, next);
  };
};
