# Design Document — Multi-Courier Integration Platform

## Overview

This service exposes a **courier-agnostic REST API** for internal consumers (OMS, web frontend). Callers pass a `courier_partner` identifier and a normalized payload; the platform routes to the correct courier adapter, persists orders and tracking history, and returns unified responses.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Unified API (OrdersController, BatchesController)      │
│  POST /orders, /bulk | GET /track | POST /cancel       │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│  Business Layer (OrdersService, BatchService)           │
│  Idempotency, audit persistence, error normalization    │
└────────────────────┬────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────┐
│  CourierRegistry (Strategy + Registry pattern)          │
│  courier_partner → ICourierAdapter                      │
└──────┬──────────────────────────────┬───────────────────┘
       │                              │
┌──────▼──────┐                ┌──────▼──────┐
│ UrbaneBolt  │                │ MockCourier │
│  Adapter    │                │  (bonus)    │
└─────────────┘                └─────────────┘
       │
┌──────▼──────────────────────────────────────┐
│  PostgreSQL: orders, tracking_history,      │
│  batches, batch_items                       │
└─────────────────────────────────────────────┘
```

## Design Pattern: Strategy + Registry (Adapter)

**Why:** Adding a courier must not change controllers, DTOs, or business services. Each courier implements `ICourierAdapter` with four operations: `authenticate`, `createShipment`, `trackShipment`, `cancelShipment`. `CourierRegistry` resolves adapters by `partnerId` at runtime via NestJS DI.

**Adding a new courier:**
1. Create `src/couriers/<name>/` with adapter, client, mapper, types.
2. Implement `ICourierAdapter`.
3. Register the adapter in `CourierModule` factory provider.
4. Add env config in `courier.config.ts`.

No changes to `OrdersController`, `CreateOrderDto`, or `OrdersService`.

## Database Schema

**Normalized status enum:** `CREATED | PICKED_UP | IN_TRANSIT | OUT_FOR_DELIVERY | DELIVERED | CANCELLED | FAILED`

### orders

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | Internal order ID |
| `order_id` | VARCHAR UNIQUE | Caller idempotency key |
| `courier_partner` | VARCHAR | e.g. `urbanebolt`, `mock` |
| `courier_order_id` | VARCHAR | Partner shipment ID |
| `awb_number` | VARCHAR | Tracking / AWB number |
| `status` | ENUM | Normalized shipment status |
| `request_payload` | JSONB | Payload sent to courier (audit) |
| `response_payload` | JSONB | Response from courier (audit) |
| `last_error` | JSONB | Failure details for reconciliation |
| `created_at`, `updated_at` | TIMESTAMPTZ | Timestamps |

### tracking_history (append-only)

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | |
| `order_id` | UUID FK → orders.id | |
| `status` | ENUM | Status at this event |
| `raw_payload` | JSONB | Courier raw tracking response |
| `recorded_at` | TIMESTAMPTZ | Event timestamp |

Rows are never updated — only inserted on create, track, or cancel.

### batches

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID PK | `batch_id` returned to client |
| `status` | ENUM | `PENDING \| PROCESSING \| COMPLETED \| PARTIAL_FAILURE` |
| `total_count` | INT | Orders in batch |
| `success_count`, `failure_count` | INT | Aggregated outcomes |
| `created_at`, `updated_at` | TIMESTAMPTZ | |

### batch_items

| Column | Type | Notes |
|--------|------|-------|
| `batch_id` | UUID FK | Parent batch |
| `order_id` | VARCHAR | Caller order key |
| `internal_order_id` | UUID FK nullable | Link to `orders.id` on success |
| `status` | ENUM | `PENDING \| SUCCESS \| FAILED` |
| `result`, `error` | JSONB | Per-order outcome |

## Bulk Processing

**Choice:** Async in-process processing with a configurable concurrency limit (`BULK_CONCURRENCY`, default 10).

1. `POST /orders/bulk` creates batch + items, returns `202` with `batch_id`.
2. Background `processBatch()` runs concurrently (default 10 parallel).
3. Client polls `GET /batches/:batch_id` for per-order results.

**Trade-offs:**

| Approach | Pros | Cons |
|----------|------|------|
| In-process (chosen) | No Redis/BullMQ infra; simple local dev | Jobs lost on process crash (mitigated by DB state) |
| BullMQ / SQS | Durable, horizontally scalable | Extra infrastructure, operational complexity |
| Sync wait | Simple client integration | HTTP timeout risk at 100 orders |

**Idempotency:** `orders.order_id` has a unique constraint. Re-submitting the same `order_id` returns the existing order without creating a duplicate shipment.

## Error Handling

All errors use a single shape:

```json
{
  "error": {
    "code": "COURIER_TIMEOUT",
    "message": "...",
    "details": [{ "field": "...", "message": "..." }],
    "request_id": "uuid",
    "timestamp": "ISO-8601"
  }
}
```

| Layer | Behavior |
|-------|----------|
| Validation | 400, field-level details |
| Unknown courier | 400, lists supported partners |
| Courier 4xx | Mapped to `COURIER_CLIENT_ERROR`; raw error logged, not leaked |
| Courier 5xx/timeout | Retry with exponential backoff, then 502/504 |
| Auth failure | Re-authenticate once, retry; then `COURIER_AUTH_ERROR` |

## UrbaneBolt Integration

Mapped from UrbaneBolt UAT API:
- Auth: `POST /api/v1/auth/getToken/`
- Create: `POST /api/v1/services/manifest/` (array payload)
- Track: `GET /api/v1/services/tracking-pub/?awb=`
- Cancel: `POST /api/v1/services/cancel/` with `{ "awbs": "..." }`

Normalized DTOs are transformed in `UrbaneBoltMapper`; HTTP/retry/auth live in `UrbaneBoltClient`.

## Assumptions

- `order_id` is provided by the caller and used as the idempotency key.
- UrbaneBolt `orderNumber` maps to our `order_id`.
- `serviceType` defaults to `SDD`; can be made configurable later.
- Email fields use a platform placeholder when not in the normalized schema.
- Production should use TypeORM migrations (`synchronize: false`) and a job queue for bulk at scale.
