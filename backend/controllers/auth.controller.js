// controllers/auth.controller.js - Handles user registration and login
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../config/db.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";

// Helper to generate JWT token
const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
};

// Register as Customer or Merchant
export const register = asyncHandler(async (req, res, next) => {
  const { name, email, phone, password, role } = req.body;

  // Restrict public registration to CUSTOMER or MERCHANT only
  const assignedRole = role === "MERCHANT" ? "MERCHANT" : "CUSTOMER";

  // Check if user already exists
  const existingUser = await prisma.user.findFirst({
    where: { OR: [{ email }, { phone }] },
  });

  if (existingUser) {
    throw new AppError(
      "User with this email or phone number already exists.",
      400,
    );
  }

  // Hash password
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);

  // Create user in database
  const newUser = await prisma.user.create({
    data: {
      name,
      email,
      phone,
      passwordHash,
      role: assignedRole,
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      createdAt: true,
    },
  });

  const token = signToken(newUser.id);

  return res.success({ user: newUser, token }, "Registration successful", 201);
});

// Login user
export const login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError("Please provide email and password", 400);
  }

  // Find user and include passwordHash for checking
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError("Incorrect email or password", 401);
  }

  const token = signToken(user.id);

  // Strip passwordHash before sending response
  const { passwordHash, ...userWithoutPassword } = user;

  return res.success(
    { user: userWithoutPassword, token },
    "Logged in successfully",
    200,
  );
});

// Get current logged-in user profile
export const getMe = asyncHandler(async (req, res, next) => {
  const { passwordHash, ...userWithoutPassword } = req.user;
  return res.success(
    userWithoutPassword,
    "User profile retrieved successfully",
    200,
  );
});
