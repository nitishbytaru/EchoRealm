import { v2 as cloudinary } from "cloudinary";
import { HttpError } from "../../utils/validate.js";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/** Uploads one image. The temp file is removed by the upload middleware. */
const uploadToCloudinary = async (localFilePath) => {
  try {
    return await cloudinary.uploader.upload(localFilePath, { resource_type: "image", folder: "echorealm" });
  } catch (error) {
    console.error("Error uploading image to Cloudinary:", error);
    throw new HttpError(502, "That image couldn't be uploaded. Please try again.");
  }
};

/** Removes an image. A leftover image is harmless, so this never fails the request. */
const deleteFromCloudinary = async (publicId) => {
  if (!publicId) return; // e.g. the default avatar
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.error("Error deleting image from Cloudinary:", error);
  }
};

export { uploadToCloudinary, deleteFromCloudinary };
