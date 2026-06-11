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

### orders
Stores every shipment with full audit trail: internal UUID, caller `order_id` (unique), courier partner, courier IDs, AWB, normalized status, request/response JSONB, and `last_error` for failed reconciliations.

### tracking_history (append-only)
One row per status event. Never updated — only inserted when tracking is fetched or status changes.

### batches / batch_items
Bulk jobs track per-order outcomes. `batch_items.status` is `PENDING | SUCCESS | FAILED` with optional `result` or `error` JSON.

## Bulk Processing

**Choice:** Async in-process processing with `p-limit` concurrency.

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

Mapped from UAT API (`sample_apis.md`):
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
