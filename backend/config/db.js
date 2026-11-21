// config/db.js - PostgreSQL database connection setup using Prisma 7 & Driver Adapter
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pkg from "pg";

const { Pool } = pkg;

// Create a native PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Setup the Prisma PG driver adapter
const adapter = new PrismaPg(pool);

// Initialize Prisma Client with the required adapter
const prisma = new PrismaClient({
  adapter,
  // log: ["query", "error", "warn"],
  log: ["error", "warn"],
});

export default prisma;
