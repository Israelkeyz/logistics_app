// controllers/shipment.controller.js - Full shipment lifecycle, payments, dispatch, and delivery verification
import crypto from "crypto";
import prisma from "../config/db.js";
import redisClient from "../config/redis.js";
import paystackClient from "../config/paystack.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { calculateShippingCost } from "../services/pricing.service.js";
import { calculateDistanceKm } from "../utils/geo.js";
import {
  sendPaymentConfirmedEmails,
  sendArrivedAtDestinationEmails,
  sendDeliveryCompletedEmails,
} from "../services/email.service.js";

// Generate unique tracking code e.g., TRK-9834215
const generateTrackingCode = () => {
  const randomNum = Math.floor(1000000 + Math.random() * 9000000);
  return `TRK-${randomNum}`;
};

// Generate secure 6-digit delivery release PIN for recipient
const generateDeliveryCode = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

/**
 * Helper to finalize payment state on a shipment and trigger notifications.
 * Used by both offline payment confirmation and Paystack webhook confirmation.
 */
export const finalizeShipmentPayment = async (
  shipmentId,
  paymentMethod,
  paystackReference = null,
) => {
  const existing = await prisma.shipment.findUnique({
    where: { id: shipmentId },
    include: { originHub: true, destinationHub: true },
  });

  if (!existing) {
    throw new AppError("Shipment not found during payment finalization", 404);
  }

  // Idempotency guard: avoid duplicating emails or status updates if already PAID
  if (existing.paymentStatus === "PAID") {
    return existing;
  }

  const updated = await prisma.shipment.update({
    where: { id: shipmentId },
    data: {
      paymentStatus: "PAID",
      paymentMethod,
      ...(paystackReference && { paystackReference }),
      status: "PAID_AT_ORIGIN", // Valid for delivery only after payment
    },
    include: {
      originHub: true,
      destinationHub: true,
    },
  });

  // Send confirmation emails asynchronously
  await sendPaymentConfirmedEmails(updated);

  return updated;
};

/**
 * @desc    Temporarily estimate shipping cost (stored in Redis cache if available)
 * @route   POST /api/shipments/estimate
 * @access  Public
 */
export const createEstimate = asyncHandler(async (req, res, next) => {
  const {
    weightKg,
    estimatedDistanceKm,
    itemType,
    originHubId,
    destinationHubId,
    homeDeliveryFee,
  } = req.body;

  if (!weightKg || !originHubId) {
    throw new AppError("Please provide weightKg and originHubId", 400);
  }

  const originHub = await prisma.dispatchPoint.findUnique({
    where: { id: originHubId },
  });
  if (!originHub) {
    throw new AppError("Invalid origin Dispatch Point selected", 404);
  }

  // Compute distance from hub coordinates if destinationHubId is provided and distance wasn't manually passed
  let distance = Number(estimatedDistanceKm) || 0;
  if (!estimatedDistanceKm && destinationHubId) {
    const destHub = await prisma.dispatchPoint.findUnique({
      where: { id: destinationHubId },
    });
    if (destHub) {
      distance = calculateDistanceKm(
        originHub.latitude,
        originHub.longitude,
        destHub.latitude,
        destHub.longitude,
      );
    }
  }

  // Estimates never include hub discounts (discountPercent = 0)
  const costCalculation = await calculateShippingCost({
    weightKg: Number(weightKg),
    estimatedDistanceKm: distance,
    itemType,
    homeDeliveryFee: homeDeliveryFee ? Number(homeDeliveryFee) : 0,
    discountPercent: 0,
  });

  const estimateId = `EST-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const estimateData = {
    estimateId,
    originHubId,
    destinationHubId: destinationHubId || null,
    weightKg: Number(weightKg),
    estimatedDistanceKm: distance,
    itemType: itemType || "GENERAL",
    ...costCalculation,
    note: "Note: This is a temporary estimate. Final price may vary after physical measurement at the Dispatch Point. Hub discounts up to 40% may apply at the station.",
    createdAt: new Date().toISOString(),
  };

  // Cache estimate in Redis for 24 hours (86400 seconds) if connected
  if (redisClient.isOpen) {
    try {
      await redisClient.setEx(
        `estimate:${estimateId}`,
        86400,
        JSON.stringify(estimateData),
      );
      console.log(`✅ Cached estimate successfully: estimate:${estimateId}`);
    } catch (err) {
      console.error("❌ Redis cache write error:", err);
    }
  } else {
    console.warn("⚠️ Redis is closed; estimate was not cached.");
  }

  return res.success(
    estimateData,
    "Shipping estimate generated successfully",
    200,
  );
});

/**
 * @desc    Generate official Waybill at Dispatch Point (Hub Admin / Super Admin only)
 * @route   POST /api/shipments
 * @access  Private (HUB_ADMIN, SUPER_ADMIN)
 */
export const createWaybill = asyncHandler(async (req, res, next) => {
  const {
    senderName,
    senderPhone,
    senderEmail,
    recipientName,
    recipientPhone,
    recipientEmail,
    recipientAddress,
    isHomeDelivery,
    homeDeliveryFee,
    originHubId,
    destinationHubId,
    itemDescription,
    itemType,
    weightKg,
    quantity,
    estimatedDistanceKm,
    discountPercent,
  } = req.body;

  // Hub Admins can only generate waybills originating from their own assigned DP
  if (req.user.role === "HUB_ADMIN") {
    if (!req.user.managedHubId || req.user.managedHubId !== originHubId) {
      throw new AppError(
        "Hub Admins can only generate waybills originating from their assigned Dispatch Point",
        403,
      );
    }
  }

  if (
    !senderName ||
    !senderPhone ||
    !senderEmail ||
    !recipientName ||
    !recipientPhone ||
    !recipientAddress ||
    !originHubId ||
    !weightKg
  ) {
    throw new AppError(
      "Please provide all required sender, recipient, and package details",
      400,
    );
  }

  const originHub = await prisma.dispatchPoint.findUnique({
    where: { id: originHubId },
  });
  if (!originHub) {
    throw new AppError("Origin Dispatch Point does not exist", 404);
  }

  let destHub = null;
  if (destinationHubId) {
    destHub = await prisma.dispatchPoint.findUnique({
      where: { id: destinationHubId },
    });
    if (!destHub) {
      throw new AppError("Destination Dispatch Point does not exist", 404);
    }
  }

  // Auto-calculate distance using coordinates if not explicitly supplied
  let distance = Number(estimatedDistanceKm) || 0;
  if (!estimatedDistanceKm && destHub) {
    distance = calculateDistanceKm(
      originHub.latitude,
      originHub.longitude,
      destHub.latitude,
      destHub.longitude,
    );
  }

  // Link senderId automatically if senderEmail matches an existing user
  const senderUser = await prisma.user.findUnique({
    where: { email: senderEmail },
  });
  const senderId = senderUser ? senderUser.id : null;

  // Calculate final price with optional homeDeliveryFee and hub discount (0, 10, 20, 30, 40)
  const pricing = await calculateShippingCost({
    weightKg: Number(weightKg),
    estimatedDistanceKm: distance,
    itemType,
    homeDeliveryFee: homeDeliveryFee ? Number(homeDeliveryFee) : 0,
    discountPercent: discountPercent ? Number(discountPercent) : 0,
  });

  const trackingCode = generateTrackingCode();
  const deliveryCode = generateDeliveryCode();

  const shipment = await prisma.shipment.create({
    data: {
      trackingCode,
      deliveryCode,
      senderId,
      senderName,
      senderPhone,
      senderEmail,
      recipientName,
      recipientPhone,
      recipientEmail,
      recipientAddress,
      isHomeDelivery:
        isHomeDelivery !== undefined ? Boolean(isHomeDelivery) : true,
      homeDeliveryFee: homeDeliveryFee ? Number(homeDeliveryFee) : 0.0,
      originHubId,
      destinationHubId: destinationHubId || null,
      itemDescription,
      itemType: itemType || "GENERAL",
      weightKg: Number(weightKg),
      quantity: quantity ? Number(quantity) : 1,
      estimatedDistanceKm: distance,
      subtotalAmount: pricing.subtotalAmount,
      discountPercent: pricing.discountPercent,
      finalAmount: pricing.finalAmount,
      status: "PENDING_PAYMENT",
      paymentStatus: "PENDING",
    },
    include: {
      originHub: true,
      destinationHub: true,
      sender: { select: { id: true, name: true, email: true, role: true } },
    },
  });

  return res.success(
    {
      shipment,
      notice:
        "Waybill generated. Shipment becomes valid for dispatch once payment is completed.",
    },
    "Waybill created successfully",
    201,
  );
});

/**
 * @desc    Public tracking endpoint to lookup shipment status via tracking code
 * @route   GET /api/shipments/track/:trackingCode
 * @access  Public
 */
export const trackShipment = asyncHandler(async (req, res, next) => {
  const { trackingCode } = req.params;

  const shipment = await prisma.shipment.findUnique({
    where: { trackingCode: trackingCode.toUpperCase() },
    include: {
      originHub: {
        select: { name: true, city: true, state: true, address: true },
      },
      destinationHub: {
        select: { name: true, city: true, state: true, address: true },
      },
      linehaulDriver: {
        select: { name: true, phone: true, vehicleTypes: true },
      },
    },
  });

  if (!shipment) {
    throw new AppError("No shipment found with this tracking code", 404);
  }

  // Strip secret deliveryCode from public tracking output
  const { deliveryCode, ...publicShipmentData } = shipment;

  return res.success(
    publicShipmentData,
    "Shipment tracking details retrieved successfully",
    200,
  );
});

/**
 * @desc    Initialize online Paystack payment for a pending shipment
 * @route   POST /api/shipments/:id/pay/online
 * @access  Private (Authenticated user)
 */
export const initializeOnlinePayment = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  const shipment = await prisma.shipment.findUnique({ where: { id } });
  if (!shipment) {
    throw new AppError("Shipment not found", 404);
  }

  if (shipment.paymentStatus === "PAID") {
    throw new AppError("This shipment has already been paid for", 400);
  }

  // Paystack expects amount in kobo (1 NGN = 100 kobo)
  const amountInKobo = Math.round(shipment.finalAmount * 100);
  const reference = `PAY-${shipment.trackingCode}-${Date.now()}`;

  // Use senderEmail if available, otherwise fallback to authenticated user's email
  const payerEmail = shipment.senderEmail || req.user.email;

  // Define frontendUrl before building callback_url
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";

  const response = await paystackClient.post("/transaction/initialize", {
    email: payerEmail,
    amount: amountInKobo,
    reference,
    // Redirect user back to React verification route after payment
    callback_url: `${frontendUrl}/payment/verify`,
    metadata: {
      shipmentId: shipment.id,
      trackingCode: shipment.trackingCode,
      custom_fields: [
        {
          display_name: "Tracking Code",
          variable_name: "tracking_code",
          value: shipment.trackingCode,
        },
      ],
    },
  });

  // Save reference on the shipment so webhook can match it reliably
  await prisma.shipment.update({
    where: { id: shipment.id },
    data: {
      paystackReference: reference,
      paymentMethod: "ONLINE_PAYSTACK",
    },
  });

  return res.success(
    {
      authorizationUrl: response.data.data.authorization_url,
      accessCode: response.data.data.access_code,
      reference,
      amountNgn: shipment.finalAmount,
    },
    "Paystack payment initialized successfully",
    200,
  );
});

/**
 * @desc    Mark an offline payment (CASH or POS) as PAID at the hub
 * @route   PATCH /api/shipments/:id/pay/offline
 * @access  Private (HUB_ADMIN, SUPER_ADMIN)
 */
export const markOfflinePaymentPaid = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { paymentMethod } = req.body; // Must be "CASH" or "POS"

  if (!["CASH", "POS"].includes(paymentMethod)) {
    throw new AppError(
      "Offline paymentMethod must be either 'CASH' or 'POS'",
      400,
    );
  }

  const shipment = await prisma.shipment.findUnique({ where: { id } });
  if (!shipment) {
    throw new AppError("Shipment not found", 404);
  }

  // Hub Admin must belong to the shipment's origin hub
  if (
    req.user.role === "HUB_ADMIN" &&
    req.user.managedHubId !== shipment.originHubId
  ) {
    throw new AppError(
      "You can only confirm offline payments for shipments at your assigned hub",
      403,
    );
  }

  const updatedShipment = await finalizeShipmentPayment(
    shipment.id,
    paymentMethod,
  );

  return res.success(
    updatedShipment,
    `Offline ${paymentMethod} payment confirmed. Shipment is now valid.`,
    200,
  );
});

/**
 * @desc    Assign a delivery agent/driver to transport shipment from Origin Hub (Point A) to Destination Hub (Point B)
 * @route   PATCH /api/shipments/:id/assign-linehaul
 * @access  Private (HUB_ADMIN, SUPER_ADMIN)
 */
export const assignLinehaulDriver = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { driverId } = req.body;

  if (!driverId) {
    throw new AppError("Please provide driverId", 400);
  }

  const shipment = await prisma.shipment.findUnique({ where: { id } });
  if (!shipment) {
    throw new AppError("Shipment not found", 404);
  }

  // Enforce payment before dispatch
  if (shipment.paymentStatus !== "PAID") {
    throw new AppError(
      "Cannot assign driver until shipment payment is confirmed as PAID",
      400,
    );
  }

  if (
    req.user.role === "HUB_ADMIN" &&
    req.user.managedHubId !== shipment.originHubId
  ) {
    throw new AppError(
      "You can only assign linehaul drivers from your own origin hub",
      403,
    );
  }

  // Verify target user is an active DELIVERY_AGENT
  const driver = await prisma.user.findUnique({ where: { id: driverId } });
  if (!driver || driver.role !== "DELIVERY_AGENT") {
    throw new AppError("Selected user is not a valid DELIVERY_AGENT", 400);
  }

  const updatedShipment = await prisma.shipment.update({
    where: { id },
    data: {
      linehaulDriverId: driver.id,
      status: "IN_TRANSIT_TO_HUB_B",
    },
    include: {
      originHub: true,
      destinationHub: true,
      linehaulDriver: {
        select: { id: true, name: true, phone: true, vehicleTypes: true },
      },
    },
  });

  return res.success(
    updatedShipment,
    "Linehaul driver assigned and shipment marked in transit to Point B",
    200,
  );
});

/**
 * @desc    Hub Admin at Point B confirms arrival of shipment at destination hub
 * @route   PATCH /api/shipments/:id/arrive-hub-b
 * @access  Private (HUB_ADMIN, SUPER_ADMIN)
 */
export const confirmArrivalAtDestinationHub = asyncHandler(
  async (req, res, next) => {
    const { id } = req.params;

    const shipment = await prisma.shipment.findUnique({
      where: { id },
      include: { originHub: true, destinationHub: true },
    });

    if (!shipment) {
      throw new AppError("Shipment not found", 404);
    }

    if (!shipment.destinationHubId) {
      throw new AppError(
        "This shipment does not have a destination hub configured",
        400,
      );
    }

    // Destination Hub Admin must match destinationHubId
    if (
      req.user.role === "HUB_ADMIN" &&
      req.user.managedHubId !== shipment.destinationHubId
    ) {
      throw new AppError(
        "Only the Hub Admin at the destination Dispatch Point can confirm arrival here",
        403,
      );
    }

    const updatedShipment = await prisma.shipment.update({
      where: { id },
      data: {
        status: "ARRIVED_HUB_B",
      },
      include: {
        originHub: true,
        destinationHub: true,
      },
    });

    // Notify recipient that item reached Point B and provide their 6-digit deliveryCode
    await sendArrivedAtDestinationEmails(updatedShipment);

    return res.success(
      updatedShipment,
      "Arrival at destination hub confirmed. Delivery code notification sent to recipient.",
      200,
    );
  },
);

/**
 * @desc    Assign last-mile delivery agent at Point B (explicit reassignment even if same driver)
 * @route   PATCH /api/shipments/:id/assign-last-mile
 * @access  Private (HUB_ADMIN, SUPER_ADMIN)
 */
export const assignLastMileAgent = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { agentId } = req.body;

  if (!agentId) {
    throw new AppError("Please provide agentId", 400);
  }

  const shipment = await prisma.shipment.findUnique({ where: { id } });
  if (!shipment) {
    throw new AppError("Shipment not found", 404);
  }

  if (
    req.user.role === "HUB_ADMIN" &&
    req.user.managedHubId !== shipment.destinationHubId
  ) {
    throw new AppError(
      "You can only assign last-mile agents for shipments at your destination hub",
      403,
    );
  }

  const agent = await prisma.user.findUnique({ where: { id: agentId } });
  if (!agent || agent.role !== "DELIVERY_AGENT") {
    throw new AppError("Selected user is not a valid DELIVERY_AGENT", 400);
  }

  const updatedShipment = await prisma.shipment.update({
    where: { id },
    data: {
      lastMileAgentId: agent.id,
      status: "OUT_FOR_DELIVERY",
    },
  });

  // Recipient contact details are provided specifically to the assigned last-mile agent
  return res.success(
    {
      shipment: updatedShipment,
      assignedAgent: {
        id: agent.id,
        name: agent.name,
        phone: agent.phone,
        vehicleTypes: agent.vehicleTypes,
      },
      recipientContactForAgent: {
        name: shipment.recipientName,
        phone: shipment.recipientPhone,
        address: shipment.recipientAddress,
        isHomeDelivery: shipment.isHomeDelivery,
      },
    },
    "Last-mile delivery agent assigned successfully",
    200,
  );
});

/**
 * @desc    Verify recipient's 6-digit delivery code and mark shipment as DELIVERED
 * @route   POST /api/shipments/:id/verify-delivery
 * @access  Private (DELIVERY_AGENT, HUB_ADMIN, SUPER_ADMIN)
 */
export const verifyDeliveryCode = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { deliveryCode } = req.body;

  if (!deliveryCode) {
    throw new AppError(
      "Please provide the 6-digit deliveryCode given by the recipient",
      400,
    );
  }

  const shipment = await prisma.shipment.findUnique({
    where: { id },
    include: { originHub: true, destinationHub: true },
  });

  if (!shipment) {
    throw new AppError("Shipment not found", 404);
  }

  if (shipment.status === "DELIVERED") {
    throw new AppError(
      "This shipment has already been marked as DELIVERED",
      400,
    );
  }

  // Only the assigned delivery agent (or authorized admin) can submit the code
  if (
    req.user.role === "DELIVERY_AGENT" &&
    shipment.lastMileAgentId !== req.user.id
  ) {
    throw new AppError(
      "You are not the assigned last-mile delivery agent for this shipment",
      403,
    );
  }

  // Strictly compare deliveryCode; neither admin nor agent can bypass without recipient's code
  if (shipment.deliveryCode !== String(deliveryCode).trim()) {
    throw new AppError(
      "Invalid delivery code. Please confirm the code directly with the recipient.",
      400,
    );
  }

  const deliveredShipment = await prisma.shipment.update({
    where: { id },
    data: {
      status: "DELIVERED",
      deliveredAt: new Date(),
    },
    include: {
      originHub: true,
      destinationHub: true,
    },
  });

  // Notify sender and recipient that delivery is complete
  await sendDeliveryCompletedEmails(deliveredShipment);

  // Omit secret deliveryCode from response payload
  const { deliveryCode: _, ...safeShipment } = deliveredShipment;

  return res.success(
    safeShipment,
    "Delivery code verified. Shipment is now marked as DELIVERED.",
    200,
  );
});

/**
 * @desc    Verify a Paystack payment by reference (works on localhost & after browser redirect)
 * @route   GET /api/shipments/pay/verify/:reference
 * @access  Public (or Private - safe because Paystack is the source of truth)
 */
export const verifyOnlinePayment = asyncHandler(async (req, res, next) => {
  const { reference } = req.params;

  if (!reference) {
    throw new AppError("Payment reference is required", 400);
  }

  // 1. Find the shipment matching this Paystack reference
  const shipment = await prisma.shipment.findUnique({
    where: { paystackReference: reference },
  });

  if (!shipment) {
    throw new AppError("No shipment found for this payment reference", 404);
  }

  // 2. If already marked PAID (e.g. via webhook), return immediately
  if (shipment.paymentStatus === "PAID") {
    return res.success(shipment, "Shipment payment is already confirmed", 200);
  }

  // 3. Verify directly with Paystack's API
  let verifyResponse;
  try {
    verifyResponse = await paystackClient.get(
      `/transaction/verify/${encodeURIComponent(reference)}`,
    );
  } catch (err) {
    throw new AppError(
      err.response?.data?.message ||
        "Failed to verify transaction with Paystack",
      400,
    );
  }

  const txData = verifyResponse.data?.data;

  // 4. Confirm status is "success" and paid amount matches expected amount in kobo
  const expectedAmountKobo = Math.round(shipment.finalAmount * 100);
  if (txData?.status !== "success" || txData?.amount < expectedAmountKobo) {
    throw new AppError(
      `Payment not successful on Paystack (status: ${txData?.status || "unknown"})`,
      400,
    );
  }

  // 5. Mark shipment PAID, set status to PAID_AT_ORIGIN, and send emails
  const updatedShipment = await finalizeShipmentPayment(
    shipment.id,
    "ONLINE_PAYSTACK",
    reference,
  );

  return res.success(
    updatedShipment,
    "Paystack payment verified and shipment confirmed",
    200,
  );
});

/**
 * @desc    Get paginated and filtered shipments scoped to the authenticated user's role
 * @route   GET /api/shipments
 * @access  Private (All authenticated roles)
 */
export const getShipments = asyncHandler(async (req, res, next) => {
  // Extract pagination and filter query parameters with safe defaults
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const { status, paymentStatus, hubId, search } = req.query;

  // Build dynamic Prisma `where` filter clause
  const where = {};

  if (status) {
    where.status = status;
  }

  if (paymentStatus) {
    where.paymentStatus = paymentStatus;
  }

  // Optional search across trackingCode, itemDescription, senderName, or recipientName
  if (search && search.trim() !== "") {
    const q = search.trim();
    where.OR = [
      { trackingCode: { contains: q, mode: "insensitive" } },
      { itemDescription: { contains: q, mode: "insensitive" } },
      { senderName: { contains: q, mode: "insensitive" } },
      { recipientName: { contains: q, mode: "insensitive" } },
    ];
  }

  // Role-based access scoping
  const role = req.user.role;

  if (role === "CUSTOMER" || role === "MERCHANT") {
    // Users see shipments they sent (by userId or matching email)
    const userOwnershipFilter = {
      OR: [{ senderId: req.user.id }, { senderEmail: req.user.email }],
    };
    where.AND = where.AND
      ? [...where.AND, userOwnershipFilter]
      : [userOwnershipFilter];
  } else if (role === "DELIVERY_AGENT") {
    // Agents see shipments assigned to them for linehaul or last-mile delivery
    const agentFilter = {
      OR: [{ linehaulDriverId: req.user.id }, { lastMileAgentId: req.user.id }],
    };
    where.AND = where.AND ? [...where.AND, agentFilter] : [agentFilter];
  } else if (role === "HUB_ADMIN") {
    // Hub Admins see shipments generated at their hub OR dispatched to their hub
    if (!req.user.managedHubId) {
      throw new AppError(
        "Hub Admin does not have an assigned Dispatch Point",
        400,
      );
    }
    const hubFilter = {
      OR: [
        { originHubId: req.user.managedHubId },
        { destinationHubId: req.user.managedHubId },
      ],
    };
    where.AND = where.AND ? [...where.AND, hubFilter] : [hubFilter];
  } else if (role === "SUPER_ADMIN") {
    // Super Admin can optionally filter by a specific hub (origin or destination)
    if (hubId) {
      const specificHubFilter = {
        OR: [{ originHubId: hubId }, { destinationHubId: hubId }],
      };
      where.AND = where.AND
        ? [...where.AND, specificHubFilter]
        : [specificHubFilter];
    }
  } else {
    throw new AppError("Unsupported user role", 403);
  }

  // Execute total count and paginated query in parallel
  const [totalItems, shipments] = await Promise.all([
    prisma.shipment.count({ where }),
    prisma.shipment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        originHub: {
          select: { id: true, name: true, city: true, state: true },
        },
        destinationHub: {
          select: { id: true, name: true, city: true, state: true },
        },
        linehaulDriver: {
          select: { id: true, name: true, phone: true, vehicleTypes: true },
        },
      },
    }),
  ]);

  // Sanitize sensitive fields per role
  const sanitizedShipments = shipments.map((item) => {
    // Never leak the 6-digit recipient release PIN in list views
    const { deliveryCode, ...rest } = item;

    // For Delivery Agents, only expose recipient phone/address if assigned as last-mile agent
    if (role === "DELIVERY_AGENT" && item.lastMileAgentId !== req.user.id) {
      return {
        ...rest,
        recipientPhone: null,
        recipientEmail: null,
        recipientAddress:
          "Assigned to Destination Hub (Contact shared at last-mile assignment)",
      };
    }

    return rest;
  });

  const totalPages = Math.ceil(totalItems / limit) || 1;

  return res.success(
    {
      shipments: sanitizedShipments,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    },
    "Shipments retrieved successfully",
    200,
  );
});
