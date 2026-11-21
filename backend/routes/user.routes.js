// routes/user.routes.js
// - User profile, directory, modal inspection & role promotion routes

import express from "express";
import {
  updateProfile,
  getUsers,
  getUserById,
  updateUserRole,
  uploadAvatar,
} from "../controllers/user.controller.js";
import { protect, restrictTo } from "../middlewares/auth.middleware.js";
import upload from "../middlewares/upload.middleware.js";

const userRouter = express.Router();

// Any authenticated user can update their own profile (and agent vehicleTypes)
userRouter.patch("/profile", protect, updateProfile);
userRouter.patch("/avatar", protect, upload.single("avatar"), uploadAvatar);

// Hub Admin & Super Admin directory & role management
userRouter.get("/", protect, restrictTo("HUB_ADMIN", "SUPER_ADMIN"), getUsers);
userRouter.get("/:id", protect, getUserById);
userRouter.patch(
  "/:id/role",
  protect,
  restrictTo("HUB_ADMIN", "SUPER_ADMIN"),
  updateUserRole,
);

export default userRouter;
