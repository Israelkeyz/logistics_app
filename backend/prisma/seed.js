// prisma/seed.js - Seeds initial Super Admin and Dispatch Points with coordinates
import "dotenv/config";
import bcrypt from "bcryptjs";
import prisma from "../config/db.js";

async function main() {
  console.log("🌱 Starting database seeding...");

  // 1. Create Default Dispatch Points with Latitude & Longitude
  const dispatchPointsData = [
    {
      name: "Lagos Hub",
      city: "Ikeja",
      state: "Lagos",
      address: "12 Airport Road, Ikeja",
      latitude: 6.5818,
      longitude: 3.3211,
    },
    {
      name: "Abuja Central Hub",
      city: "Garki",
      state: "Abuja",
      address: "45 Herbert Macaulay Way",
      latitude: 9.0227,
      longitude: 7.4877,
    },
    {
      name: "Port Harcourt Hub",
      city: "Port Harcourt",
      state: "Rivers",
      address: "10 Aba Road",
      latitude: 4.8156,
      longitude: 7.0498,
    },
    {
      name: "Makurdi Hub",
      city: "Makurdi",
      state: "Benue",
      address: "5 Ali Akilu Road",
      latitude: 7.7327,
      longitude: 8.5214,
    },
    {
      name: "Kano Hub",
      city: "Kano",
      state: "Kano",
      address: "22 Ibrahim Taiwo Road",
      latitude: 12.0022,
      longitude: 8.592,
    },
  ];

  for (const dp of dispatchPointsData) {
    await prisma.dispatchPoint.upsert({
      where: { state: dp.state },
      update: { latitude: dp.latitude, longitude: dp.longitude },
      create: dp,
    });
  }
  console.log("✅ Dispatch Points seeded with coordinates.");

  // 2. Create Default Super Admin
  const adminEmail = "superadmin@logistics.ng";
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash("SuperAdmin@123", salt);

    await prisma.user.create({
      data: {
        name: "System Super Admin",
        email: adminEmail,
        phone: "08000000000",
        passwordHash,
        role: "SUPER_ADMIN",
        isEmailVerified: true,
      },
    });
    console.log("✅ Super Admin created.");
  }

  // 3. Create Default Pricing Rule
  const existingPricing = await prisma.pricingRule.findFirst();
  if (!existingPricing) {
    await prisma.pricingRule.create({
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
    console.log("✅ Default pricing rule created.");
  }

  console.log("🌱 Seeding finished successfully.");
}

main()
  .catch((e) => {
    console.error("❌ Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
