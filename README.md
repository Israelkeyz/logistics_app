# NaijaDrop — Nationwide Nigerian Logistics & Waybill Platform

NaijaDrop is a full-stack parcel dispatch, waybill management, and PIN-verified delivery platform built for intercity and last-mile logistics across Nigeria. It connects senders, merchants, dispatch hubs, delivery agents, and platform administrators through a single workflow—from dynamic distance/weight cost estimation and Paystack payments to hub-to-hub linehaul tracking and recipient release code verification.

---

## Overview & Problem Solved

Intercity parcel shipping and e-commerce fulfillment in Nigeria often suffer from opaque pricing, manual paper waybills, unverified handovers, and disconnected payment records across physical dispatch points. NaijaDrop solves this by giving every shipment a unique tracking code (`TRK-...`), a central pricing engine, dual online/offline payment reconciliation, and a 6-digit recipient release PIN required before a parcel can be marked `DELIVERED`.

### Roles & Who Each Serves

| Role               | Who It Serves                        | Key Capabilities                                                                                                                                                                                                                       |
| :----------------- | :----------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Customer**       | Individual senders & recipients      | View personal shipments, track waybills, pay pending hub waybills online via Paystack, and update profile/avatar.                                                                                                                      |
| **Merchant**       | E-commerce sellers & businesses      | Monitor order dispatches, track logistics spend and pending payments, run rate estimates, and manage merchant profile.                                                                                                                 |
| **Delivery Agent** | Linehaul drivers & last-mile riders  | View assigned transit or last-mile tasks, access recipient delivery info on last-mile assignments, verify 6-digit release PINs, and manage available vehicle types (`MOTORCYCLE`, `VAN`, `CAR`, `TRUCK`).                              |
| **Hub Admin**      | City Dispatch Point (`DP`) operators | Generate waybills (with `0%–40%` hub discounts and home delivery options), confirm offline `CASH`/`POS` payments, assign linehaul drivers and last-mile agents, confirm hub arrivals, print receipts, and promote customers to agents. |
| **Super Admin**    | Platform & network leadership        | View nationwide shipment, revenue, and user metrics; filter and manage all shipments across hubs; assign roles and `HUB_ADMIN` hub ownership; create/toggle dispatch hubs; and edit pricing rules live.                                |

---

## Core Features & Architecture

NaijaDrop separates a **React 19 + Vite** single-page client from a **Node.js + Express** REST API backed by **PostgreSQL (via Prisma)** and **Redis**.

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                           React 19 + Vite Client                         │
│  Public Home (Estimate & Hubs) · Live Tracking · Paystack Verify Callback   │
│  Role-Scoped Dashboards: Customer · Merchant · Agent · Hub Admin · Super   │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │ Axios (JWT Bearer) + REST / JSON
                                      ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                        Node.js + Express REST API                          │
│  Auth & RBAC · Geolocation Distance & Dynamic Pricing · Waybill Lifecycle   │
│  Paystack Init/Verify/Webhook · Brevo Emails · Cloudinary Avatar Stream     │
└──────────────────┬───────────────────────────────┬─────────────────────────┘
                   │ Prisma ORM                    │ Cache / Sessions
                   ▼                               ▼
     ┌──────────────────────────┐    ┌──────────────────────────┐
     │   PostgreSQL (Neon DB)   │    │          Redis           │
     │ Users · Hubs · Shipments │    │  Read/Lookup Caching     │
     │ PricingRules · Audit/Ref │    │                          │
     └──────────────────────────┘    └──────────────────────────┘
```

---

## Key Workflows

**Instant Cost Estimation & Waybill Generation:**
Calculates distance between dispatch points and applies base fee, per-kg weight, per-km distance, item category multipliers (GENERAL, ELECTRONICS, FRAGILE, PERISHABLE), optional home delivery fees, and hub discounts (0%–40%).

**End-to-End Shipment Lifecycle:**
Tracks status across PENDING_PAYMENT, PAID_AT_ORIGIN, IN_TRANSIT_TO_HUB_B, ARRIVED_HUB_B, OUT_FOR_DELIVERY, and DELIVERED, with recipient PIN release verification.

**Payments & Notifications:**
Supports Paystack online checkout (with callback verification and webhook handling) alongside Hub Admin offline CASH/POS confirmation, transactional emails via Brevo, and face-cropped avatar uploads via Cloudinary.

**Responsive & Night-Mode UX:**
Uses Tailwind CSS v4 @theme tokens and class-based dark/light mode across public pages and viewport-locked dashboards with independent tab scrolling, confirmation dialogs, and feedback toasts.

---

## Tech Stack

### Frontend

**React 19 & Vite**
**Tailwind CSS v4** (`@tailwindcss/vite`, `@theme`, class-based night mode)
**React Router v7 (react-router-dom)**
**TanStack Query v5 (`@tanstack/react-query`)**
**Axios & Lucide React**

### Backend & Infrastructure

**Node.js & Express** (cors, helmet, multer)
**Prisma ORM with PostgreSQL** (`Neon`)
**Redis** for caching
**Paystack REST API & Webhooks**
**Brevo transactional email API**
**Cloudinary** (cloudinary v2 stream upload) for user avatars
**Vercel deployment configuration** (separate root directories for backend and frontend, plus SPA rewrite rules)

---

## Database & Migration Progression

The PostgreSQL schema was evolved incrementally through ordered Prisma migrations rather than ad-hoc table edits, establishing core models for users and roles, dispatch hubs with coordinates, dynamic pricing rules, and shipments with payment references, hub assignments, and delivery verification codes.

An idempotent seeding script (prisma/seed.js) populates initial dispatch points across Nigerian cities, default pricing rules, and baseline accounts/test data so local environments can be initialized cleanly and repeatedly.

## Local Setup Guide

### Prerequisites

- Node.js (v18+ recommended)
- A PostgreSQL database (e.g., Neon) and a Redis instance
- API keys/credentials for Paystack, Brevo, and Cloudinary

### 1. Clone the Repository

```bash
git clone <repo-url>
cd logistics_app
```

### 2. Configure & Run the Backend

```bash
cd backend
npm install
```

Create `backend/.env` with your environment variables:

```env
PORT=5000
NODE_ENV=development
FRONTEND_URL="http://localhost:5173"

DATABASE_URL="postgresql://<user>:<password>@<host>/<dbname>?sslmode=require"
REDIS_URL="redis://<user>:<password>@<host>:<port>"

JWT_SECRET="replace-with-a-strong-secret"
JWT_EXPIRES_IN="7d"

PAYSTACK_SECRET_KEY="sk_test_..."
PAYSTACK_PUBLIC_KEY="..."

BREVO_API_KEY="xkeysib-..."
BREVO_SENDER_EMAIL="noreply@yourdomain.com"
BREVO_SENDER_NAME="Logistics App"

CLOUDINARY_CLOUD_NAME="your_cloud_name"
CLOUDINARY_API_KEY="your_api_key"
CLOUDINARY_API_SECRET="your_api_secret"
```

Generate the Prisma client, apply migrations, seed the database, and start the API server:

```
npx prisma generate
npx prisma migrate deploy
node prisma/seed.js
npm run dev
```

_(If `npm run dev` is not defined in `backend/package.json`, run `node server.js`.)_

## 3. Configure & Run the Frontend

- Open a second terminal in the project root:

```
cd frontend
npm install
```

- Create frontend/.env:

```
VITE_API_BASE_URL=http://localhost:5000/api
```

- Start the Vite development server:

```
npm run dev
```

- Open `http://localhost:5173` in your browser.

---

## Engineering Highlights & Challenges

1. **Role-Scoped Data Privacy & 6-Digit PIN Handover:**
   A single `GET /api/shipments` endpoint enforces role-based filtering across five roles and masks sensitive recipient contact/address details for delivery agents until a shipment is assigned for last-mile delivery, while keeping the 6-digit release PIN hidden from list responses until verified at handover.
2. **Paystack Raw-Body Webhook Integrity + Redirect Verification:**
   Express body parsing preserves `req.rawBody` alongside JSON parsing so Paystack HMAC webhook signatures can be verified reliably, paired with a `/payment/verify` frontend callback route and explicit `callback_url` initialization so browser redirects and asynchronous webhooks stay consistent.

3. **Viewport-Locked Dashboards & Live Waybill Pricing:**
   Dashboard shells lock the outer viewport (`h-screen overflow-hidden`) with a fixed desktop sidebar / mobile tab strip and an independently scrollable content pane, while the Hub Admin waybill form debounces estimate calls and applies hub discounts (`0%–40%`) to display a live, night-mode-compatible price preview before creation.

---

## Visual Feedback

### 1. Landing Page & Instant Estimator:

![Landing Page and Shipping Estimator](/docs/screenshots/01-home-estimator.png)

### 2. Live Waybill Tracking & Progress Stepper:

![Live Waybill Tracking](./docs/screenshots/02-tracking-page.png)

### 3. Hub Admin Waybill Generator with Live Price Preview:

![Hub Admin Dashboard](/docs/screenshots/03-hub-admin-dashboard.png)
![Hub Admin Waybill Generator](/docs/screenshots/03-hub-admin-waybill.gif)

### 4. Delivery Agent Tasks & 6-Digit PIN Verification:

![Delivery Agent PIN Verification](/docs/screenshots/04-agent-delivery.png)

### 5. Customer / Merchant Dashboard & Paystack Checkout:

![Customer Dashboard](/docs/screenshots/05-customer-dashboard.png)
![Merchant Dashboard](/docs/screenshots/05-merchant-dashboard.png)

### 6. Super Admin Analytics & Live Pricing Editor:

![Super Admin Dashboard](/docs/screenshots/06-super-admin-dashboard.png)
