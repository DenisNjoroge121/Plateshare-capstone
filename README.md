# PlateShare — Hyperlocal Surplus Food Rescue

PlateShare connects food vendors (bakeries, cafes, and cafeterias) with community claimants (shelters, kitchens, and individuals) to redistribute fresh surplus food before expiration. It directly supports **UN SDG 12 (Responsible Consumption and Production)** and **SDG 2 (Zero Hunger)**.

## Live Deployment & Demo Accounts
- **Frontend (Live):** `https://YOUR-CLIENT-URL.vercel.app`
- **Backend API (Live):** `https://YOUR-API-URL.onrender.com`
- **Demo Vendor:** `bakery@plateshare.app` / `Password123!`
- **Demo Claimant:** `shelter@plateshare.app` / `Password123!`

## Key Features
- **Role-Based Authentication:** JWT-based sign-up and sign-in with `VENDOR` and `CLAIMANT` roles.
- **Surplus Marketplace:** Lists active, non-expired food batches with remaining portion counts, estimated weight per portion, and live expiration countdowns.
- **Atomic Batch Reservation & Auto-Expiry (Advanced Feature):** Uses a database transaction and conditional stock decrement so concurrent claims cannot over-book portions, automatically releases unclaimed holds after 30 minutes, and tracks rescued food (`kg`) and estimated CO₂ prevented (`kg CO2e`).
- **Vendor Publishing & Pickup Tracking:** Vendors publish surplus batches; claimants view active holds and mark pickups as completed.

## Tech Stack
- **Backend:** NestJS, TypeScript, Prisma (`@prisma/adapter-pg`), PostgreSQL, Passport JWT, Jest, Supertest
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Axios, Lucide React

## Local Setup

### 1. Backend (`api/`)
```bash
cd api
npm install
# Create .env with DATABASE_URL, JWT_SECRET, and PORT=3000
npx prisma migrate deploy
npx prisma db seed
npm run start:dev

## 2. `DEPLOYMENT.md`

```markdown
# Deployment Guide — PlateShare

## Backend (`api/`)
- **Hosting Platform:** Render (Web Service)
- **Root Directory:** `api`
- **Build Command:** `npm install && npx prisma generate && npm run build`
- **Start Command:** `npm run start:prod`
- **Environment Variables:**
  - `DATABASE_URL` — PostgreSQL connection string
  - `JWT_SECRET` — Secret key for signing JWT access tokens
  - `PORT` — Runtime port provided by host

### Backend Issues Resolved
1. **Prisma Driver Adapter Initialization:** Configured `PrismaService` and the seed script to pass a `PrismaPg` pool adapter to `PrismaClient` rather than calling the constructor with no arguments.
2. **Cross-Origin Requests:** Enabled CORS in `src/main.ts` so the deployed frontend origin can call protected and public API endpoints.

## Frontend (`client/`)
- **Hosting Platform:** Vercel
- **Root Directory:** `client`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables:**
  - `VITE_API_URL` — Live backend base URL (e.g., `https://YOUR-API-URL.onrender.com`)

### Frontend Issues Resolved
1. **Type-Only Imports Under `verbatimModuleSyntax`:** Updated TypeScript type/interface imports in `src/App.tsx` to use `import type` so `tsc -b && vite build` succeeds.
2. **Client-Side Routing Fallback:** Added `vercel.json` rewriting routes to `/` so refreshing pages does not return a 404.