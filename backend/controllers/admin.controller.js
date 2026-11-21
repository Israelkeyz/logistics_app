// controllers/admin.controller.js
// - Dispatch points, dynamic pricing configuration, and super admin stats
import prisma from "../config/db.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";

/**
 * @desc    Get all active Dispatch Points (public for estimate calculator & hub selection)
 * @route   GET /api/hubs
 * @access  Public
 */
export const getDispatchPoints = asyncHandler(async (req, res, next) => {
  const includeInactive = req.query.includeInactive === "true";

  const hubs = await prisma.dispatchPoint.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: { state: "asc" },
  });

  return res.success(hubs, "Dispatch points retrieved successfully", 200);
});

/**
 * @desc    Create a new Dispatch Point with latitude & longitude (Super Admin only)
 * @route   POST /api/hubs
 * @access  Private (SUPER_ADMIN)
 */
export const createDispatchPoint = asyncHandler(async (req, res, next) => {
  const { name, city, state, address, latitude, longitude } = req.body;

  if (!name || !city || !state || !address) {
    throw new AppError(
      "Please provide name, city, state, and address for the Dispatch Point",
      400,
    );
  }

  const hub = await prisma.dispatchPoint.create({
    data: {
      name: name.trim(),
      city: city.trim(),
      state: state.trim(),
      address: address.trim(),
      latitude: latitude !== undefined ? Number(latitude) : 6.5244,
      longitude: longitude !== undefined ? Number(longitude) : 3.3792,
      isActive: true,
    },
  });

  return res.success(hub, "Dispatch point created successfully", 201);
});

/**
 * @desc    Update an existing Dispatch Point (Super Admin only)
 * @route   PATCH /api/hubs/:id
 * @access  Private (SUPER_ADMIN)
 */
export const updateDispatchPoint = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { name, city, state, address, latitude, longitude, isActive } =
    req.body;

  const existing = await prisma.dispatchPoint.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError("Dispatch point not found", 404);
  }

  const updatedHub = await prisma.dispatchPoint.update({
    where: { id },
    data: {
      ...(name !== undefined && { name: name.trim() }),
      ...(city !== undefined && { city: city.trim() }),
      ...(state !== undefined && { state: state.trim() }),
      ...(address !== undefined && { address: address.trim() }),
      ...(latitude !== undefined && { latitude: Number(latitude) }),
      ...(longitude !== undefined && { longitude: Number(longitude) }),
      ...(isActive !== undefined && { isActive: Boolean(isActive) }),
    },
  });

  return res.success(updatedHub, "Dispatch point updated successfully", 200);
});

/**
 * @desc    Get current pricing algorithm rules
 * @route   GET /api/admin/pricing
 * @access  Private (HUB_ADMIN, SUPER_ADMIN)
 */
export const getPricingRules = asyncHandler(async (req, res, next) => {
  let rule = await prisma.pricingRule.findFirst();

  if (!rule) {
    rule = await prisma.pricingRule.create({
      data: {
        baseFee: 1500.0,
        perKgRate: 250.0,
        perKmRate: 50.0,
        itemTypeMultipliers: {
          GENERAL: 1.0,
          ELECTRONICS: 1.4,
          FRAGILE: 1.5,
          PERISHABLE: 1.3,
        },
      },
    });
  }

  return res.success(rule, "Pricing rules retrieved successfully", 200);
});

/**
 * @desc    Update pricing algorithm fees & multipliers (Super Admin only)
 * @route   PATCH /api/admin/pricing
 * @access  Private (SUPER_ADMIN)
 */
export const updatePricingRules = asyncHandler(async (req, res, next) => {
  const { baseFee, perKgRate, perKmRate, itemTypeMultipliers } = req.body;

  let rule = await prisma.pricingRule.findFirst();

  const updatedData = {
    ...(baseFee !== undefined && { baseFee: Number(baseFee) }),
    ...(perKgRate !== undefined && { perKgRate: Number(perKgRate) }),
    ...(perKmRate !== undefined && { perKmRate: Number(perKmRate) }),
    ...(itemTypeMultipliers !== undefined && { itemTypeMultipliers }),
  };

  if (!rule) {
    rule = await prisma.pricingRule.create({
      data: {
        baseFee: updatedData.baseFee ?? 1500.0,
        perKgRate: updatedData.perKgRate ?? 250.0,
        perKmRate: updatedData.perKmRate ?? 50.0,
        itemTypeMultipliers: updatedData.itemTypeMultipliers ?? {
          GENERAL: 1.0,
          ELECTRONICS: 1.4,
          FRAGILE: 1.5,
          PERISHABLE: 1.3,
        },
      },
    });
  } else {
    rule = await prisma.pricingRule.update({
      where: { id: rule.id },
      data: updatedData,
    });
  }

  return res.success(rule, "Pricing algorithm updated successfully", 200);
});

/**
 * @desc    Get platform-wide statistics for Super Admin dashboard
 * @route   GET /api/admin/stats
 * @access  Private (SUPER_ADMIN)
 */
export const getAdminStats = asyncHandler(async (req, res, next) => {
  const [
    totalShipments,
    deliveredShipments,
    pendingPaymentShipments,
    paidRevenueAgg,
    usersByRole,
    totalHubs,
  ] = await Promise.all([
    prisma.shipment.count(),
    prisma.shipment.count({ where: { status: "DELIVERED" } }),
    prisma.shipment.count({ where: { paymentStatus: "PENDING" } }),
    prisma.shipment.aggregate({
      where: { paymentStatus: "PAID" },
      _sum: { finalAmount: true },
    }),
    prisma.user.groupBy({
      by: ["role"],
      _count: { role: true },
    }),
    prisma.dispatchPoint.count({ where: { isActive: true } }),
  ]);

  const roleCounts = usersByRole.reduce((acc, entry) => {
    acc[entry.role] = entry._count.role;
    return acc;
  }, {});

  return res.success(
    {
      shipments: {
        total: totalShipments,
        delivered: deliveredShipments,
        pendingPayment: pendingPaymentShipments,
        inProgress: Math.max(totalShipments - deliveredShipments, 0),
      },
      revenue: {
        totalPaidNgn: paidRevenueAgg._sum.finalAmount || 0,
      },
      users: {
        byRole: roleCounts,
        totalUsers: Object.values(roleCounts).reduce((sum, n) => sum + n, 0),
      },
      hubs: {
        activeCount: totalHubs,
      },
    },
    "Admin dashboard statistics retrieved successfully",
    200,
  );
});
