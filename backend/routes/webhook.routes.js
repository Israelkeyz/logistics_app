// routes/webhook.routes.js - Webhook endpoints for third-party payment providers
import express from "express";
import { handlePaystackWebhook } from "../controllers/webhook.controller.js";

const router = express.Router();

router.post("/paystack", handlePaystackWebhook);

export default router;
