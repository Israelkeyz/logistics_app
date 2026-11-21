// routes/shipment.routes.js
// - Shipment, payment, dispatch, and delivery routes
import express from "express";
import {
  getShipments,
  createEstimate,
  createWaybill,
  trackShipment,
  initializeOnlinePayment,
  verifyOnlinePayment,
  markOfflinePaymentPaid,
  assignLinehaulDriver,
  confirmArrivalAtDestinationHub,
  assignLastMileAgent,
  verifyDeliveryCode,
} from "../controllers/shipment.controller.js";
import { protect, restrictTo } from "../middlewares/auth.middleware.js";

const shipmentRouter = express.Router();

// Public routes
shipmentRouter.post("/estimate", createEstimate);
shipmentRouter.get("/track/:trackingCode", trackShipment);
shipmentRouter.get("/pay/verify/:reference", verifyOnlinePayment);

// Authenticated routes (Role-scoped list & payment initialization)
shipmentRouter.get("/", protect, getShipments);
shipmentRouter.post("/:id/pay/online", protect, initializeOnlinePayment);

// Hub Admin & Super Admin operational routes
shipmentRouter.post(
  "/",
  protect,
  restrictTo("HUB_ADMIN", "SUPER_ADMIN"),
  createWaybill,
);
shipmentRouter.patch(
  "/:id/pay/offline",
  protect,
  restrictTo("HUB_ADMIN", "SUPER_ADMIN"),
  markOfflinePaymentPaid,
);
shipmentRouter.patch(
  "/:id/assign-linehaul",
  protect,
  restrictTo("HUB_ADMIN", "SUPER_ADMIN"),
  assignLinehaulDriver,
);
shipmentRouter.patch(
  "/:id/arrive-hub-b",
  protect,
  restrictTo("HUB_ADMIN", "SUPER_ADMIN"),
  confirmArrivalAtDestinationHub,
);
shipmentRouter.patch(
  "/:id/assign-last-mile",
  protect,
  restrictTo("HUB_ADMIN", "SUPER_ADMIN"),
  assignLastMileAgent,
);

// Delivery verification route (Assigned Delivery Agent or Hub/Super Admin)
shipmentRouter.post(
  "/:id/verify-delivery",
  protect,
  restrictTo("DELIVERY_AGENT", "HUB_ADMIN", "SUPER_ADMIN"),
  verifyDeliveryCode,
);

export default shipmentRouter;
