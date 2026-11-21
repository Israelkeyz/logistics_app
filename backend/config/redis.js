// config/redis.js - Robust Redis client configuration with graceful fallback
import "dotenv/config";
import { createClient } from "redis";

const redisClient = createClient({
  url: process.env.REDIS_URL,
  socket: {
    // Limit reconnection attempts so it doesn't spam the console infinitely
    reconnectStrategy: (retries) => {
      if (retries > 3) {
        console.warn(
          "⚠️ Redis connection failed. Continuing without Redis cache.",
        );
        return new Error("Max reconnection retries reached");
      }
      return Math.min(retries * 500, 3000);
    },
  },
});

redisClient.on("error", (err) => {
  // Suppress repetitive socket close error logs when Redis is offline
  if (
    !err.message.includes("Socket closed") &&
    !err.message.includes("ECONNREFUSED")
  ) {
    console.error("❌ Redis Error:", err.message);
  }
});

// Attempt connection safely without crashing server startup
try {
  await redisClient.connect();
  console.log("🔗 Connected to Redis cache service successfully.");
} catch (err) {
  console.warn(
    "⚠️ Warning: Redis server is offline. Temporary caching will be disabled until Redis is started.",
  );
}

export default redisClient;
