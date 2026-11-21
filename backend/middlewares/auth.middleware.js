// middleware/auth.middleware.js - JWT Authentication & Role-Based Access Control (RBAC)
import jwt from "jsonwebtoken";
import prisma from "../config/db.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Authenticate JWT token and attach user to request object
export const protect = asyncHandler(async (req, res, next) => {
  let token;

  // Check header for Bearer token
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) {
    throw new AppError("Not authorized, token missing", 401);
  }

  // Verify token
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  // Check if user still exists in database
  const currentUser = await prisma.user.findUnique({
    where: { id: decoded.id },
    include: { managedHub: true, agentHub: true },
  });

  if (!currentUser) {
    throw new AppError(
      "The user belonging to this token no longer exists.",
      401,
    );
  }

  // Attach user to request
  req.user = currentUser;
  next();
});

// Restrict access to specific roles
export const restrictTo = (...allowedRoles) => {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(
        `User role '${req.user.role}' is unauthorized to access this route`,
        403,
      );
    }
    next();
  };
};
