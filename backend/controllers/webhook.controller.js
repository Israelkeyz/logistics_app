// controllers/webhook.controller.js
// - Handles incoming Paystack webhook events

import crypto from "crypto";
import prisma from "../config/db.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { finalizeShipmentPayment } from "./shipment.controller.js";

/**
 * @desc    Verify Paystack webhook signature and automatically mark shipment PAID
 * @route   POST /api/webhooks/paystack
 * @access  Public (Verified via Paystack HMAC signature)
 */
export const handlePaystackWebhook = asyncHandler(async (req, res, next) => {
  const signature = req.headers["x-paystack-signature"];
  if (!signature) {
    throw new AppError("Missing Paystack signature header", 401);
  }

  // Compute expected HMAC SHA512 using raw request body buffer
  const rawBody = req.rawBody || JSON.stringify(req.body);
  const expectedSignature = crypto
    .createHmac("sha512", process.env.PAYSTACK_SECRET_KEY || "")
    .update(rawBody)
    .digest("hex");

  if (signature !== expectedSignature) {
    throw new AppError("Invalid Paystack webhook signature", 401);
  }

  const event = req.body;

  // Handle successful charge event
  if (event.event === "charge.success") {
    const reference = event.data?.reference;

    if (reference) {
      const shipment = await prisma.shipment.findUnique({
        where: { paystackReference: reference },
      });

      if (shipment) {
        await finalizeShipmentPayment(
          shipment.id,
          "ONLINE_PAYSTACK",
          reference,
        );
      }
    }
  }

  // Acknowledge receipt to Paystack immediately
  return res.status(200).json({ received: true });
});
