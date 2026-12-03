# Individual Contributions

This capstone project was completed **solo** (1 contributor).

## Denis Njoroge — Full-Stack, Backend, Frontend, Testing & Deployment
- **Database & Seed Data:** Designed the PostgreSQL schema (`User`, `FoodBatch`, `Reservation`), configured Prisma with `PrismaPg`, and created the idempotent seed script (`api/prisma/seed.ts`).
- **Backend API (`api/`):** Implemented JWT authentication, role guards (`VENDOR` / `CLAIMANT`), batch creation and active listing endpoints, transactional batch reservations with conditional stock decrement, 30-minute hold expiration, pickup status updates, and SDG impact calculation.
- **Automated Testing (`api/`):** Authored unit tests (`api/src/reservations/reservations.service.spec.ts`) with a mocked Prisma service and end-to-end tests (`api/test/reservations.e2e-spec.ts`) covering batch creation, valid reservation, and over-claim rejection.
- **Frontend UI (`client/`):** Built the React + TypeScript + Tailwind interface with the SDG impact banner, demo/standard auth flows, marketplace batch cards, vendor batch form, and pickup management.
- **Deployment & Documentation:** Deployed the backend and frontend, verified live functionality against the repository, and authored `README.md`, `DEPLOYMENT.md`, and `CONTRIBUTIONS.md`.