// routes/admin.routes.js
// - Dispatch hubs, pricing rules, and super admin stats routes

import express from "express";
import {
  getDispatchPoints,
  createDispatchPoint,
  updateDispatchPoint,
  getPricingRules,
  updatePricingRules,
  getAdminStats,
} from "../controllers/admin.controller.js";
import { protect, restrictTo } from "../middlewares/auth.middleware.js";

// Hub router mounted at /api/hubs
const hubRouter = express.Router();
hubRouter.get("/", getDispatchPoints);
hubRouter.post("/", protect, restrictTo("SUPER_ADMIN"), createDispatchPoint);
hubRouter.patch(
  "/:id",
  protect,
  restrictTo("SUPER_ADMIN"),
  updateDispatchPoint,
);

// Admin router mounted at /api/admin
const adminRouter = express.Router();
adminRouter.get("/stats", protect, restrictTo("SUPER_ADMIN"), getAdminStats);
adminRouter.get(
  "/pricing",
  protect,
  restrictTo("HUB_ADMIN", "SUPER_ADMIN"),
  getPricingRules,
);
adminRouter.patch(
  "/pricing",
  protect,
  restrictTo("SUPER_ADMIN"),
  updatePricingRules,
);

export { hubRouter, adminRouter };
