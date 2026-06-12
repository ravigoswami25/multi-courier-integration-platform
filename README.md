# Multi-Courier Integration Platform

Backend service for e-commerce logistics with a unified, courier-agnostic API. UrbaneBolt is the first live integration; MockCourier demonstrates plug-in extensibility.

## Tech Stack

- **NestJS** + TypeScript
- **PostgreSQL** + TypeORM
- **Axios** for courier HTTP clients
- **p-limit** for concurrent bulk processing

## Prerequisites

- Node.js 20+
- Docker & Docker Compose (for PostgreSQL)
- npm

## Setup

1. **Clone and install dependencies**

```bash
npm install
```

2. **Configure environment**

```bash
cp .env.example .env
```

Edit `.env` — replace `[YOUR-PASSWORD]` in `DATABASE_URL` with your Supabase database password:

```env
DATABASE_URL=postgresql://postgres.hsgebqlnocpggsxcfogq:YOUR_PASSWORD@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true
URBANEBOLT_USERNAME=your_username
URBANEBOLT_PASSWORD=your_password
```

For first-time schema setup, optionally set `DATABASE_DIRECT_URL` (port `5432`) so TypeORM can run migrations/sync through a direct connection instead of the pooler.

3. **Run the application**

```bash
# Development (auto-reload)
npm run start:dev

# Production build
npm run build
npm run start:prod
```

The API listens on `http://localhost:3000`.

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | HTTP port | `3000` |
| `DATABASE_URL` | Supabase/PostgreSQL connection string (pooler, port 6543) | required |
| `DATABASE_DIRECT_URL` | Direct Supabase connection (port 5432) for migrations/sync | optional |
| `COURIER_RETRY_COUNT` | Max retries for courier 5xx/timeout | `3` |
| `COURIER_RETRY_BASE_DELAY_MS` | Base backoff delay | `500` |
| `BULK_CONCURRENCY` | Parallel orders in bulk processing | `10` |
| `URBANEBOLT_BASE_URL` | UrbaneBolt UAT base URL | `https://uat.urbanebolt.in` |
| `URBANEBOLT_CUSTOMER_CODE` | Customer code for manifest | `UEBCUS0008` |
| `URBANEBOLT_USERNAME` | Auth username | — |
| `URBANEBOLT_PASSWORD` | Auth password | — |
| `URBANEBOLT_TIMEOUT_MS` | HTTP timeout | `10000` |

## API Endpoints

Base path: `/api/v1`

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/orders` | Create a single shipment |
| `POST` | `/orders/bulk` | Bulk create (max 100), returns `batch_id` |
| `GET` | `/orders/:order_id/track` | Track shipment status |
| `POST` | `/orders/:order_id/cancel` | Cancel shipment |
| `GET` | `/batches/:batch_id` | Poll bulk batch results |
| `GET` | `/health` | Health check |

### Create Order (MockCourier example)

```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Content-Type: application/json" \
  -d '{
    "courier_partner": "mock",
    "order_id": "ORD-001",
    "payment_mode": "PREPAID",
    "pickup_address": {
      "name": "Warehouse",
      "phone": "9876543210",
      "address_line1": "123 Industrial Area",
      "city": "Gurgaon",
      "state": "Haryana",
      "pincode": "122001"
    },
    "delivery_address": {
      "name": "Customer",
      "phone": "9123456789",
      "address_line1": "456 Main Street",
      "city": "Delhi",
      "state": "Delhi",
      "pincode": "110001"
    },
    "package": {
      "weight_kg": 1.5,
      "description": "Books",
      "dimensions": { "length_cm": 20, "width_cm": 15, "height_cm": 10 }
    }
  }'
```

### Bulk Create

```bash
curl -X POST http://localhost:3000/api/v1/orders/bulk \
  -H "Content-Type: application/json" \
  -d '{
    "orders": [
      { "...": "same shape as single order, order_id ORD-002" },
      { "...": "order_id ORD-003" }
    ]
  }'
```

Returns `202` with `batch_id`. Poll:

```bash
curl http://localhost:3000/api/v1/batches/<batch_id>
```

### Track

```bash
curl http://localhost:3000/api/v1/orders/ORD-001/track
```

### Cancel

```bash
curl -X POST http://localhost:3000/api/v1/orders/ORD-001/cancel \
  -H "Content-Type: application/json" \
  -d '{ "courier_partner": "mock", "reason": "Customer request" }'
```

## Testing

```bash
# Unit tests
npm test

# E2E tests (uses in-memory SQLite — no Docker required)
npm run test:e2e
```

For local PostgreSQL instead of Supabase, use `docker compose up -d` and set `DATABASE_URL=postgresql://courier:courier@localhost:5432/courier_platform`.

## How to Add a New Courier

1. Create `src/couriers/<partner>/` with:
   - `<partner>.adapter.ts` — implements `ICourierAdapter`
   - `<partner>.client.ts` — HTTP client with retry/auth
   - `<partner>.mapper.ts` — normalized DTO ↔ courier payload
   - `<partner>.types.ts` — courier-specific types

2. Register in `src/couriers/factory/courier.module.ts`:

```typescript
{
  provide: COURIER_ADAPTERS,
  useFactory: (mock, urbanebolt, delhivery) => [mock, urbanebolt, delhivery],
  inject: [MockCourierAdapter, UrbaneBoltAdapter, DelhiveryAdapter],
}
```

3. Add config keys in `src/config/courier.config.ts` and `.env.example`.

No changes needed to controllers, unified DTOs, or `OrdersService`.

## Project Structure

```
src/
├── modules/          # Feature modules (orders, batches, health)
├── couriers/         # Pluggable courier adapters
├── common/           # DTOs, errors, filters, utils
├── config/           # Environment configuration
└── database/         # TypeORM entities and migrations
```

## Documentation

- [DESIGN.md](docs/DESIGN.md) — architecture, patterns, schema, trade-offs
- [postman/](postman/) — Postman collection for all endpoints
- [sample_apis.md](sample_apis.md) — UrbaneBolt UAT curl examples

## Supported Couriers

| Partner ID | Status |
|------------|--------|
| `mock` | Fully functional (dev/test) |
| `urbanebolt` | Wired to UAT API (requires credentials) |
| `delhivery` | Wired to staging API (requires API token + client config) |
