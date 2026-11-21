// services/pricing.service.js
// - Handles dynamic shipping cost calculations
import prisma from "../config/db.js";

/**
 * Calculates shipping cost based on weight, distance, item type, and home delivery fee.
 * Formula: BaseFee + (weight * perKgRate) + (distance * perKmRate) * itemTypeMultiplier + homeDeliveryFee
 */
export const calculateShippingCost = async ({
  weightKg,
  estimatedDistanceKm,
  itemType,
  homeDeliveryFee = 0,
  discountPercent = 0,
}) => {
  let rule = await prisma.pricingRule.findFirst();

  const baseFee = rule ? rule.baseFee : 1500.0;
  const perKgRate = rule ? rule.perKgRate : 250.0;
  const perKmRate = rule ? rule.perKmRate : 50.0;

  const multipliers =
    rule && rule.itemTypeMultipliers
      ? rule.itemTypeMultipliers
      : {
          GENERAL: 1.0,
          ELECTRONICS: 1.4,
          FRAGILE: 1.5,
          PERISHABLE: 1.3,
        };

  const normalizedItemType = (itemType || "GENERAL").toUpperCase();
  const multiplier = multipliers[normalizedItemType] || 1.0;

  // Calculate base transit subtotal
  const weightCost = weightKg * perKgRate;
  const distanceCost = estimatedDistanceKm * perKmRate;
  const transitSubtotal = (baseFee + weightCost + distanceCost) * multiplier;

  // Add home delivery fee if applicable
  const parsedHomeDeliveryFee = Number(homeDeliveryFee) || 0;
  const subtotalAmount =
    Math.round((transitSubtotal + parsedHomeDeliveryFee) * 100) / 100;

  // Apply Hub discount if valid (0%, 10%, 20%, 30%, 40%)
  const validDiscount = [0, 10, 20, 30, 40].includes(Number(discountPercent))
    ? Number(discountPercent)
    : 0;

  let discountAmount = (subtotalAmount * validDiscount) / 100;
  let finalAmount = Math.round((subtotalAmount - discountAmount) * 100) / 100;

  return {
    subtotalAmount,
    discountPercent: validDiscount,
    finalAmount,
    breakdown: {
      baseFee,
      weightCost,
      distanceCost,
      homeDeliveryFee: parsedHomeDeliveryFee,
      itemType: normalizedItemType,
      multiplier,
    },
  };
};
