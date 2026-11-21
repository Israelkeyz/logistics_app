// controllers/user.controller.js
// - Profile management, user directory, details modal & role assignment

import prisma from "../config/db.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { uploadBufferToCloudinary } from "../config/cloudinary.js";

const VALID_VEHICLES = ["MOTORCYCLE", "VAN", "CAR", "TRUCK"];

/**
 * @desc    Upload user avatar image to Cloudinary and save avatarUrl in database
 * @route   PATCH /api/users/avatar
 * @access  Private (All authenticated users)
 */
export const uploadAvatar = asyncHandler(async (req, res, next) => {
  // Ensure Multer parsed an uploaded file
  if (!req.file) {
    throw new AppError(
      "Please select an image file to upload (field name: 'avatar')",
      400,
    );
  }

  // Ensure Cloudinary environment variables are configured
  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    throw new AppError(
      "Cloudinary credentials are not configured on the server",
      500,
    );
  }

  // Upload image buffer to Cloudinary
  let uploadResult;
  try {
    uploadResult = await uploadBufferToCloudinary(
      req.file.buffer,
      "logistics_avatars",
    );
  } catch (err) {
    throw new AppError(`Cloudinary upload failed: ${err.message}`, 500);
  }

  // Save the secure HTTPS Cloudinary URL in PostgreSQL
  const updatedUser = await prisma.user.update({
    where: { id: req.user.id },
    data: {
      avatarUrl: uploadResult.secure_url,
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      avatarUrl: true,
      vehicleTypes: true,
      managedHubId: true,
      agentHubId: true,
      updatedAt: true,
    },
  });

  return res.success(
    {
      user: updatedUser,
      avatarUrl: uploadResult.secure_url,
    },
    "Avatar uploaded and profile updated successfully",
    200,
  );
});

/**
 * @desc    Update current user's profile info (and delivery agent vehicles if applicable)
 * @route   PATCH /api/users/profile
 * @access  Private (All authenticated users)
 */
export const updateProfile = asyncHandler(async (req, res, next) => {
  const { name, phone, avatarUrl, vehicleTypes } = req.body;

  // Explicitly block any attempt to self-escalate role or hub assignment
  if (req.body.role || req.body.managedHubId || req.body.agentHubId) {
    throw new AppError(
      "You cannot modify your own role or dispatch hub assignment",
      403,
    );
  }

  const updateData = {};

  if (name !== undefined) {
    if (!name.trim()) throw new AppError("Name cannot be empty", 400);
    updateData.name = name.trim();
  }

  if (phone !== undefined) {
    if (!phone.trim()) throw new AppError("Phone number cannot be empty", 400);
    // Ensure phone isn't already taken by another user
    const existingPhone = await prisma.user.findFirst({
      where: { phone: phone.trim(), NOT: { id: req.user.id } },
    });
    if (existingPhone) {
      throw new AppError(
        "This phone number is already in use by another account",
        400,
      );
    }
    updateData.phone = phone.trim();
  }

  if (avatarUrl !== undefined) {
    updateData.avatarUrl = avatarUrl;
  }

  // Only DELIVERY_AGENT users can update their available vehicleTypes
  if (vehicleTypes !== undefined) {
    if (req.user.role !== "DELIVERY_AGENT") {
      throw new AppError("Only delivery agents can update vehicle types", 403);
    }
    if (!Array.isArray(vehicleTypes)) {
      throw new AppError("vehicleTypes must be an array of vehicle types", 400);
    }
    const normalizedVehicles = vehicleTypes.map((v) => String(v).toUpperCase());
    const hasInvalid = normalizedVehicles.some(
      (v) => !VALID_VEHICLES.includes(v),
    );
    if (hasInvalid) {
      throw new AppError(
        `Invalid vehicle type. Allowed: ${VALID_VEHICLES.join(", ")}`,
        400,
      );
    }
    updateData.vehicleTypes = normalizedVehicles;
  }

  const updatedUser = await prisma.user.update({
    where: { id: req.user.id },
    data: updateData,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      avatarUrl: true,
      vehicleTypes: true,
      managedHubId: true,
      agentHubId: true,
      updatedAt: true,
    },
  });

  return res.success(updatedUser, "Profile updated successfully", 200);
});

/**
 * @desc    Get paginated & filtered users list (Super Admin & Hub Admin)
 * @route   GET /api/users
 * @access  Private (HUB_ADMIN, SUPER_ADMIN)
 */
export const getUsers = asyncHandler(async (req, res, next) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const { role, name, hubId } = req.query;
  const where = {};

  // Filter by name (case-insensitive partial match)
  if (name && name.trim() !== "") {
    where.name = { contains: name.trim(), mode: "insensitive" };
  }

  if (req.user.role === "SUPER_ADMIN") {
    // Super Admin can filter by any role and by managedHubId (to locate Hub Admins)
    if (role) {
      where.role = String(role).toUpperCase();
    }
    if (hubId) {
      where.OR = [{ managedHubId: hubId }, { agentHubId: hubId }];
    }
  } else if (req.user.role === "HUB_ADMIN") {
    // Hub Admins can view delivery agents and customers (for promoting to agent)
    if (role) {
      const requestedRole = String(role).toUpperCase();
      if (!["DELIVERY_AGENT", "CUSTOMER"].includes(requestedRole)) {
        throw new AppError(
          "Hub Admins can only view delivery agents and customers",
          403,
        );
      }
      where.role = requestedRole;
    } else {
      where.role = { in: ["DELIVERY_AGENT", "CUSTOMER"] };
    }
  }

  const [totalItems, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        avatarUrl: true,
        vehicleTypes: true,
        managedHubId: true,
        managedHub: {
          select: { id: true, name: true, city: true, state: true },
        },
        agentHubId: true,
        agentHub: { select: { id: true, name: true, city: true, state: true } },
        createdAt: true,
      },
    }),
  ]);

  const totalPages = Math.ceil(totalItems / limit) || 1;

  return res.success(
    {
      users,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    },
    "Users retrieved successfully",
    200,
  );
});

/**
 * @desc    Get full details of a specific user (for dashboard User Details Modal)
 * @route   GET /api/users/:id
 * @access  Private (HUB_ADMIN, SUPER_ADMIN, or self)
 */
export const getUserById = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  // Users can always view their own full details; otherwise require HUB_ADMIN or SUPER_ADMIN
  if (
    req.user.id !== id &&
    !["HUB_ADMIN", "SUPER_ADMIN"].includes(req.user.role)
  ) {
    throw new AppError(
      "You are not authorized to view this user's details",
      403,
    );
  }

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isEmailVerified: true,
      avatarUrl: true,
      vehicleTypes: true,
      managedHubId: true,
      managedHub: true,
      agentHubId: true,
      agentHub: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: {
          sentShipments: true,
          drivenShipments: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError("User not found", 404);
  }

  // Hub Admin cannot inspect SUPER_ADMIN or other HUB_ADMIN accounts
  if (
    req.user.role === "HUB_ADMIN" &&
    req.user.id !== id &&
    !["CUSTOMER", "MERCHANT", "DELIVERY_AGENT"].includes(user.role)
  ) {
    throw new AppError("Hub Admins cannot view administrative accounts", 403);
  }

  return res.success(user, "User details retrieved successfully", 200);
});

/**
 * @desc    Update a user's role and dispatch hub assignment (Hub Admin -> Agent; Super Admin -> Agent / Hub Admin)
 * @route   PATCH /api/users/:id/role
 * @access  Private (HUB_ADMIN, SUPER_ADMIN)
 */
export const updateUserRole = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { role, managedHubId, agentHubId, vehicleTypes } = req.body;

  if (!role) {
    throw new AppError("Target role is required", 400);
  }

  const targetRole = String(role).toUpperCase();
  const targetUser = await prisma.user.findUnique({ where: { id } });

  if (!targetUser) {
    throw new AppError("Target user not found", 404);
  }

  // Prevent changing a SUPER_ADMIN's role via this endpoint
  if (targetUser.role === "SUPER_ADMIN") {
    throw new AppError("Super Admin roles cannot be modified", 403);
  }

  const dataToUpdate = {};

  if (req.user.role === "HUB_ADMIN") {
    // Hub Admin can only promote CUSTOMER to DELIVERY_AGENT
    if (targetRole !== "DELIVERY_AGENT") {
      throw new AppError(
        "Hub Admins can only assign the DELIVERY_AGENT role",
        403,
      );
    }
    if (targetUser.role !== "CUSTOMER") {
      throw new AppError(
        "Hub Admins can only promote registered CUSTOMER accounts to DELIVERY_AGENT",
        400,
      );
    }

    dataToUpdate.role = "DELIVERY_AGENT";
    // Assign agent to Hub Admin's managed hub unless another hubId is specified
    dataToUpdate.agentHubId = agentHubId || req.user.managedHubId || null;

    if (vehicleTypes && Array.isArray(vehicleTypes)) {
      dataToUpdate.vehicleTypes = vehicleTypes.map((v) =>
        String(v).toUpperCase(),
      );
    }
  } else if (req.user.role === "SUPER_ADMIN") {
    // Super Admin can set CUSTOMER, MERCHANT, DELIVERY_AGENT, or HUB_ADMIN
    const allowedBySuperAdmin = [
      "CUSTOMER",
      "MERCHANT",
      "DELIVERY_AGENT",
      "HUB_ADMIN",
    ];
    if (!allowedBySuperAdmin.includes(targetRole)) {
      throw new AppError(`Invalid target role '${targetRole}'`, 400);
    }

    dataToUpdate.role = targetRole;

    if (targetRole === "HUB_ADMIN") {
      // Hub Admins must be assigned to a valid Dispatch Point
      const hubToAssign = managedHubId || targetUser.managedHubId;
      if (!hubToAssign) {
        throw new AppError(
          "A valid managedHubId (Dispatch Point) is required when assigning HUB_ADMIN",
          400,
        );
      }
      const hubExists = await prisma.dispatchPoint.findUnique({
        where: { id: hubToAssign },
      });
      if (!hubExists) {
        throw new AppError("Specified Dispatch Point does not exist", 404);
      }
      dataToUpdate.managedHubId = hubToAssign;
    } else if (managedHubId) {
      // Allow reassigning managedHubId even if role is already HUB_ADMIN
      const hubExists = await prisma.dispatchPoint.findUnique({
        where: { id: managedHubId },
      });
      if (!hubExists) {
        throw new AppError("Specified Dispatch Point does not exist", 404);
      }
      dataToUpdate.managedHubId = managedHubId;
    }

    if (targetRole === "DELIVERY_AGENT") {
      if (agentHubId) {
        dataToUpdate.agentHubId = agentHubId;
      }
      if (vehicleTypes && Array.isArray(vehicleTypes)) {
        dataToUpdate.vehicleTypes = vehicleTypes.map((v) =>
          String(v).toUpperCase(),
        );
      }
    }
  }

  const updatedUser = await prisma.user.update({
    where: { id },
    data: dataToUpdate,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      vehicleTypes: true,
      managedHubId: true,
      managedHub: { select: { id: true, name: true, city: true, state: true } },
      agentHubId: true,
      agentHub: { select: { id: true, name: true, city: true, state: true } },
      updatedAt: true,
    },
  });

  return res.success(
    updatedUser,
    `User role updated to ${updatedUser.role}`,
    200,
  );
});
