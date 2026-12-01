# E-Commerce Platform Architecture

## 1. High-Level System Architecture

```
                        +---------------------------+
                        |   Nginx Reverse Proxy     |
                        |  (TLS, Rate Limit, Gzip)  |
                        +-------------+-------------+
                                      |
              +-----------------------+-----------------------+
              |                                               |
              v                                               v
+---------------------------+                   +---------------------------+
|   Web App (React + Vite)  |                   |  REST API (NestJS v1)     |
|  - Storefront             |                   |  - Auth & RBAC (JWT)      |
|  - Tabular Admin          |                   |  - Validation & Swagger   |
|  - Aspida + React Query   |                   |  - Idempotent Orders      |
+---------------------------+                   +-------------+-------------+
                                                              |
+---------------------------+                                 |
| Mobile App (Expo / RN)    |---------------------------------+
|  - iOS / Android          |                                 |
|  - Shared /api/v1 Contract|           +---------------------+---------------------+
+---------------------------+           |                                           |
                                        v                                           v
                          +---------------------------+               +---------------------------+
                          |  PostgreSQL 16 (TypeORM)  |               |   Redis 7 + BullMQ        |
                          |  - Migrations Only        |               |  - Response/Catalog Cache |
                          |  - Row-level Locking      |               |  - Token Revocation       |
                          |  - Audit & Financial Logs |               |  - Rate Limit & Queues    |
                          +---------------------------+               +-------------+-------------+
                                                                                    |
                                                                                    v
                                                                      +---------------------------+
                                                                      |  Background Worker        |
                                                                      |  - Emails & Invoices      |
                                                                      |  - Stock Alerts & Cleanup |
                                                                      +---------------------------+
```

## 2. Repository Folder Structure

```
.
├── .github/workflows/          # CI/CD pipeline (test, build, DigitalOcean deploy)
├── docs/                       # Architecture, DB ERD, deployment, backup/recovery guides
├── infrastructure/
│   ├── nginx/                  # Nginx reverse proxy configs (dev & prod TLS)
│   └── scripts/                # Backup, restore, migration scripts
├── backend/                    # NestJS REST API & BullMQ Background Worker
│   ├── src/
│   │   ├── common/             # Guards, decorators, filters, interceptors, pipes, utils
│   │   ├── config/             # Typed env configuration & validation
│   │   ├── database/
│   │   │   ├── entities/       # All 28 TypeORM entities
│   │   │   ├── migrations/     # Version-controlled TypeORM migrations
│   │   │   └── seeds/          # RBAC & realistic dev seed scripts
│   │   ├── modules/            # Feature modules (auth, users, products, orders, etc.)
│   │   └── worker.ts           # Standalone BullMQ worker entrypoint
│   └── test/                   # Jest integration & concurrency tests
├── frontend/                   # React + TypeScript Storefront & Admin Dashboard
│   ├── src/
│   │   ├── api/                # Aspida typed REST client + Axios interceptors
│   │   ├── ui-kit/             # Reusable dark/light themeable UI components & DataTable
│   │   ├── stores/             # Zustand stores (auth, cart, theme, notifications)
│   │   ├── routes/             # TanStack Router route definitions
│   │   ├── features/
│   │   │   ├── storefront/     # Home, catalog, product detail, cart, checkout, account
│   │   │   └── admin/          # Sidebar, analytics, tabular CRUD modules
│   │   └── test/               # Vitest unit & integration tests
├── mobile/                     # React Native + Expo Customer App
│   ├── src/
│   │   ├── api/                # Axios client + shared API types
│   │   ├── components/         # Native reusable UI components (dark/light aware)
│   │   ├── navigation/         # Auth, Main Tabs, Stack navigators
│   │   ├── screens/            # Splash, Onboarding, Home, Catalog, Cart, Checkout, Account
│   │   ├── stores/             # Zustand stores (auth, cart, theme)
│   │   └── __tests__/          # Jest + React Native Testing Library tests
├── e2e/                        # Playwright E2E customer & admin workflow tests
├── docker-compose.yml          # Development stack
├── docker-compose.prod.yml     # Production stack
└── .env.example                # Documented environment template
```

## 3. Security & Concurrency Design

1. **Authentication & Token Lifecycle**:
   - Passwords hashed with `argon2id`.
   - Short-lived JWT Access Token (15m) + rotating Refresh Token (7d) stored as SHA-256 hash in PostgreSQL (`refresh_tokens` / Redis revocation set). Reuse of a rotated token revokes the entire token family.
   - RBAC via `roles`, `permissions`, and `user_roles` enforced at controller/handler level using `@RequirePermissions(...)`.
2. **Overselling Prevention & Idempotency**:
   - `POST /api/v1/orders` requires an `Idempotency-Key` header (or generates/validates per checkout intent) stored uniquely in `orders.idempotency_key`.
   - Order placement executes inside a single PostgreSQL transaction (`QueryRunner`), locking `inventory` rows in deterministic `variant_id` order with `SELECT ... FOR UPDATE` (`pessimistic_write`) and checking `available_quantity >= requested_quantity` before creating `orders`, `order_items`, and `inventory_movements`.
3. **Trusted Server-Side Payment Verification**:
   - Payment intents are created server-side; order payment confirmation occurs via signed webhook verification (HMAC-SHA256 / Stripe webhook signature) or server-side gateway lookup — never trusting client-supplied payment statuses.
4. **Admin Tabular UI & Auditability**:
   - All Admin CRUD modules use the centralized `DataTable` component (sorting, filtering, pagination, row selection, bulk actions, column visibility, CSV export) and structured tabular forms.
   - Sensitive admin actions (`POST`/`PATCH`/`DELETE`) are recorded in `audit_logs` with actor ID, IP, user-agent, before/after diff, and request ID.
