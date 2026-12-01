# E-commerce — Production-Ready E-Commerce Platform

Full-stack monorepo managed with **Yarn Berry (`yarn@4.9.1`)** via **Corepack**, featuring a Customer Storefront, Dynamic Storefront CMS, Tabular Admin Dashboard, NestJS REST API, PostgreSQL + TypeORM migrations, Redis + BullMQ background worker, React Native Expo mobile app, and Docker / DigitalOcean deployment.

## Workspace Structure

- `backend/` (`@ecommerce/backend`) — NestJS REST API & BullMQ worker
- `frontend/` (`@ecommerce/frontend`) — React storefront & tabular admin dashboard
- `mobile/` (`@ecommerce/mobile`) — React Native + Expo mobile app
- `packages/shared/` (`@ecommerce/shared`) — Shared TypeScript contracts & helpers
- `e2e/` (`@ecommerce/e2e`) — Playwright end-to-end tests

## Documentation

- [Architecture & Security](docs/ARCHITECTURE.md)
- [Database ERD & Schema](docs/DATABASE.md)
- [DigitalOcean Deployment & Backup Guide](docs/DEPLOYMENT_DIGITALOCEAN.md)

---

## Local Development Setup

### Prerequisites

- **Node.js** >= 22
- **Corepack** (bundled with Node.js)
- **Docker & Docker Compose** (for local PostgreSQL 16 and Redis 7)

### 1. Enable Corepack & Install Dependencies

```bash
corepack enable
yarn install
```

### 2. Configure Environment Variables

Copy each `.env.example` file and customize secrets if needed:

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp mobile/.env.example mobile/.env
```

### 3. Start PostgreSQL & Redis (Docker Compose)

```bash
yarn docker:up
```

To stop local containers:

```bash
yarn docker:down
```

### 4. Run Database Migrations & Seed Initial Data

```bash
yarn migration:run
yarn seed
```

To revert the most recent migration:

```bash
yarn migration:revert
```

Default seeded accounts:

- **Admin**: `admin@aethercommerce.io` / `Admin@123456!`
- **Customer**: `customer@aethercommerce.io` / `Customer@123456!`

### 5. Start Development Applications

Start API, BullMQ background worker, and React storefront together:

```bash
yarn dev
```

Or start each application independently:

```bash
yarn dev:backend      # NestJS REST API (http://localhost:4000/api/v1, Swagger: /api/docs)
yarn dev:worker       # BullMQ background job worker
yarn dev:storefront   # React Web Storefront & Admin Dashboard (http://localhost:5173)
yarn dev:mobile       # Expo Mobile App (React Native)
```

---

## Build, Type-Check, Lint, Format & Test Scripts

Run across all workspaces from the project root:

```bash
yarn build         # Build shared, backend, and frontend production bundles
yarn typecheck     # TypeScript type-check across all workspaces
yarn lint          # Run ESLint across backend, frontend, mobile, shared, and e2e
yarn lint:fix      # Auto-fix ESLint issues across the monorepo
yarn format        # Format codebase with Prettier
yarn format:check  # Check formatting without modifying files (used in CI)
yarn test          # Run unit & component tests (Jest + Vitest + RNTL)
yarn test:e2e      # Run Playwright E2E tests (requires running app + DB)
```

### Editor Integration

- `.editorconfig`, `.prettierrc`, and `.vscode/settings.json` are included for automatic format-on-save (`Prettier`) and ESLint auto-fix (`source.fixAll.eslint`) using ESLint flat config (`eslint.config.mjs`).
