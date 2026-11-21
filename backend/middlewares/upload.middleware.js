// middleware/upload.middleware.js
// - Multer memory storage & image validation middleware

import multer from "multer";
import { AppError } from "../utils/AppError.js";

// Store uploaded file in RAM buffer temporarily before streaming to Cloudinary
const storage = multer.memoryStorage();

// Allow only standard image MIME types
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
  ];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        "Invalid file type. Only JPEG, PNG, and WEBP images are allowed.",
        400,
      ),
      false,
    );
  }
};

// Configure Multer with a 1MB file size limit
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 1 * 1024 * 1024, // 1MB max
  },
});

export default upload;
