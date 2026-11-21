// server.js - Main Express Application Entry Point
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";

// Import custom middleware & routers
import { responseHandler } from "./middlewares/response.middleware.js";
import { globalErrorHandler } from "./middlewares/error.middleware.js";
import authRouter from "./routes/auth.routes.js";
import shipmentRouter from "./routes/shipment.routes.js";
import webhookRoutes from "./routes/webhook.routes.js";
import redisClient from "./config/redis.js";
import { adminRouter, hubRouter } from "./routes/admin.routes.js";
import userRouter from "./routes/user.routes.js";

const app = express();
const PORT = process.env.PORT || 5000;

// 1. Security & Body Parser Middleware (preserve rawBody for Paystack HMAC verification)
app.use(helmet());

const allowedOrigins = [
  "http://localhost:5173",
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf.toString();
    },
  }),
);
app.use(express.urlencoded({ extended: true }));

// 2. Attach Unified Response Helpers (res.success & res.fail)
app.use(responseHandler);

// 3. Mount API Routes
app.use("/api/webhooks", webhookRoutes);
app.use("/api/auth", authRouter);
app.use("/api/shipments", shipmentRouter);
app.use("/api/hubs", hubRouter);
app.use("/api/users", userRouter);
app.use("/api/admin", adminRouter);

// Root welcome route (prevents 404 when opening the base backend URL in a browser)
app.get("/", (req, res) => {
  return res.success(
    {
      service: "NaijaDrop Logistics API",
      status: "UP",
      healthEndpoint: "/api/health",
      timestamp: new Date().toISOString(),
    },
    "NaijaDrop Logistics Backend API is running",
  );
});

// Health check route
app.get("/api/health", (req, res) => {
  return res.success(
    {
      status: "UP",
      timestamp: new Date().toISOString(),
      database: "Connected",
      redis: redisClient.isOpen ? "Connected" : "Disconnected",
    },
    "Server is healthy",
  );
});

// 4. Handle 404 Undefined Routes
app.use((req, res, next) => {
  return res.fail(`Can't find ${req.originalUrl} on this server!`, 404);
});

// 5. Global Error Handling Middleware
app.use(globalErrorHandler);

// 6. Start Server
// app.listen(PORT, () => {
//   console.log(
//     `🚀 Server running in ${process.env.NODE_ENV || "development"} mode on port ${PORT}`,
//   );
// });
if (process.env.VERCEL !== "1") {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

export default app;
