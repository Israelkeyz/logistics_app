// config/cloudinary.js - Cloudinary v2 configuration & stream upload helper
import "dotenv/config";
import { v2 as cloudinary } from "cloudinary";

// Configure Cloudinary using credentials from .env
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**
 * Uploads a file buffer directly to Cloudinary via upload_stream.
 * Automatically resizes and crops images to a 400x400 face-centered avatar.
 */
export const uploadBufferToCloudinary = (
  fileBuffer,
  folder = "logistics_avatars",
) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: [
          { width: 400, height: 400, crop: "fill", gravity: "face" },
          { quality: "auto", fetch_format: "auto" },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      },
    );

    // Write the memory buffer into the Cloudinary upload stream
    uploadStream.end(fileBuffer);
  });
};

export default cloudinary;
