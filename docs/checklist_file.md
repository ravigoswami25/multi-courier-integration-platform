# Multi-Courier Integration Platform — Requirements Checklist

Assignment reference: Backend Engineering Interview Assignment — Multi-Courier Integration Platform.

**Legend**
- ✅ Done — implemented and verifiable in repo
- ⚠️ Partial — implemented with known gaps or not live-verified
- ❌ Not done — missing or not yet satisfied
- 🔲 N/A — not required by assignment

**Last reviewed:** against current codebase (`src/`, `docs/`, `postman/`, `README.md`, `sample_apis.md`).

---

## 1. Overview & Goals

| # | Requirement | Status | Evidence / Notes |
|---|-------------|--------|------------------|
| 1.1 | UrbaneBolt as first concrete integration | ✅ | `src/couriers/urbanebolt/` — client, mapper, adapter |
| 1.2 | Future couriers need minimal code changes | ✅ | Strategy + Registry pattern; register in `courier.module.ts` only |
| 1.3 | Consumers call ONE unified API with `courier_partner` | ✅ | `src/modules/orders/orders.controller.ts` |

---

## 2. Reference API — UrbaneBolt UAT

Minimum operations from assignment / `sample_apis.md`:

| # | UrbaneBolt Operation | Endpoint (UAT) | Status | Implementation |
|---|---------------------|----------------|--------|----------------|
| 2.1 | Authentication | `POST /api/v1/auth/getToken/` | ⚠️ | `urbanebolt.client.ts` — response field (`token` / `access_token`) assumed; **not live-verified** |
| 2.2 | Create order / shipment | `POST /api/v1/services/manifest/` | ⚠️ | `urbanebolt.client.ts` + `urbanebolt.mapper.ts` — payload matches sample; **response AWB parsing assumed** |
| 2.3 | Track shipment / status | `GET /api/v1/services/tracking-pub/?awb=` | ⚠️ | `urbanebolt.client.ts` — **tracking response shape assumed** |
| 2.4 | Cancel order | `POST /api/v1/services/cancel/` `{ "awbs": "..." }` | ⚠️ | `urbanebolt.client.ts` — body shape matches sample |
| 2.5 | Optional APIs (label, pincode, NDR, ePOD, etc.) | Various in `sample_apis.md` | 🔲 | Not required; not implemented |

---

## 3. Functional Requirements

### 3.1 Unified API for Consumers

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 3.1.1 | `POST /api/v1/orders` | ✅ | `orders.controller.ts` |
| 3.1.2 | `GET /api/v1/orders/{order_id}/track` | ✅ | `orders.controller.ts` |
| 3.1.3 | `POST /api/v1/orders/{order_id}/cancel` | ✅ | `orders.controller.ts` |
| 3.1.4 | `POST /api/v1/orders/bulk` | ✅ | `orders.controller.ts` |
| 3.1.5 | `GET /api/v1/batches/{batch_id}` (poll bulk results) | ✅ | `batches.controller.ts` |
| 3.1.6 | Courier-agnostic contract | ✅ | `src/common/dto/create-order.dto.ts`, `cancel-order.dto.ts` |
| 3.1.7 | Every mutating body accepts `courier_partner` | ✅ | Create + cancel DTOs; bulk items each include it |
| 3.1.8 | Caller does not need UrbaneBolt payload knowledge | ✅ | Mapping isolated in `urbanebolt.mapper.ts` |

### 3.2 Pluggable Courier Architecture

Adding a new courier tomorrow must **NOT** require:

| # | Constraint | Status | Evidence |
|---|------------|--------|----------|
| 3.2.1 | Changing controllers / routes | ✅ | Routes fixed; new courier = new adapter + registry entry |
| 3.2.2 | Changing unified request/response DTOs | ✅ | DTOs in `src/common/dto/` |
| 3.2.3 | Modifying existing courier implementations | ✅ | `mock/` and `urbanebolt/` are independent |
| 3.2.4 | Modifying business logic in services | ✅ | `OrdersService` uses `CourierRegistry` only |
| 3.2.5 | Design pattern documented | ✅ | `docs/DESIGN.md` — Strategy + Registry (Adapter) |

### 3.3 Order & Tracking Persistence

**`orders` table**

| # | Field | Status | Evidence |
|---|-------|--------|----------|
| 3.3.1 | Internal order ID (UUID) | ✅ | `order.entity.ts` → `id` |
| 3.3.2 | Courier partner used | ✅ | `courierPartner` |
| 3.3.3 | Courier order/shipment ID | ✅ | `courierOrderId` |
| 3.3.4 | AWB number | ✅ | `awbNumber` |
| 3.3.5 | Current shipment status (normalized enum) | ✅ | `status` — `ShipmentStatus` enum |
| 3.3.6 | Full request payload to courier | ✅ | `requestPayload` (JSON) |
| 3.3.7 | Full response from courier | ✅ | `responsePayload` (JSON) |
| 3.3.8 | Created / updated timestamps | ✅ | `createdAt`, `updatedAt` |
| 3.3.9 | Failure audit for reconciliation | ✅ | `lastError` on failed creates |

**`tracking_history` table (append-only)**

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 3.3.10 | Separate append-only table | ✅ | `tracking-history.entity.ts` |
| 3.3.11 | Record on every status update | ✅ | Insert on create, track, cancel in `orders.service.ts` |
| 3.3.12 | Timestamp per event | ✅ | `recordedAt` |
| 3.3.13 | Raw payload per event | ✅ | `rawPayload` |

### 3.4 Bulk Order Processing (≤ 100 orders)

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 3.4.1 | `POST /api/v1/orders/bulk` accepts up to 100 orders | ✅ | `bulk-create-orders.dto.ts` — `@ArrayMaxSize(100)` |
| 3.4.2 | Process concurrently / asynchronously (not 100 sequential in one HTTP call) | ✅ | `batch.service.ts` — background `processBatch()` + `runWithConcurrency()` |
| 3.4.3 | Each order may use different `courier_partner` | ✅ | Per-item `CreateOrderDto` in bulk array |
| 3.4.4 | Partial success — per-order success/failure with reason | ✅ | `batch_items.status`, `error`, `result`; poll `GET /batches/:id` |
| 3.4.5 | Idempotent on `order_id` (no duplicate shipments) | ✅ | Unique `orders.order_id`; `OrdersService.createOrder` returns existing |
| 3.4.6 | Responsive API — return `batch_id` immediately | ✅ | HTTP `202` + `batch_id` from `batch.service.ts` |
| 3.4.7 | Choice and trade-offs documented | ✅ | `docs/DESIGN.md` — in-process async vs BullMQ |

### 3.5 Error Handling

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 3.5.1 | Validation errors → HTTP 400, field-level structure | ✅ | `ValidationPipe` in `main.ts` + `AllExceptionsFilter` |
| 3.5.2 | Unknown `courier_partner` → HTTP 400 + supported list | ✅ | `courier.registry.ts` → `UNKNOWN_COURIER` |
| 3.5.3 | Courier 4xx → normalized codes, no raw leak to client | ✅ | `urbanebolt.client.ts` → `COURIER_CLIENT_ERROR` |
| 3.5.4 | Courier 5xx / timeout / network → retry + backoff (configurable) | ✅ | `retry.service.ts` + env `COURIER_RETRY_*` |
| 3.5.5 | After retries, fail gracefully + persist failure | ✅ | `orders.service.ts` → `persistFailure()` + `lastError` |
| 3.5.6 | Auth failure → re-authenticate + one retry | ✅ | `urbanebolt.client.ts` — 401 handler |
| 3.5.7 | Log failures: order_id, courier_partner, request_id, error type, stack | ✅ | `orders.service.ts`, `batch.service.ts`, `AllExceptionsFilter` |
| 3.5.8 | Single normalized error shape on ALL endpoints | ✅ | `{ error: { code, message, details, request_id, timestamp } }` |

**Normalized error codes defined:** `VALIDATION_ERROR`, `UNKNOWN_COURIER`, `COURIER_CLIENT_ERROR`, `COURIER_SERVER_ERROR`, `COURIER_TIMEOUT`, `COURIER_AUTH_ERROR`, `ORDER_NOT_FOUND`, `BATCH_NOT_FOUND`, `INTERNAL_ERROR` (`error-codes.ts`).

---

## 4. Non-Functional Requirements

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 4.1 | Config-driven: base URLs, credentials, timeouts, retries from env | ✅ | `src/config/`, `.env.example` |
| 4.2 | No hardcoded secrets in source | ⚠️ | Credentials in env; **`sample_apis.md` contains plaintext UAT credentials — redact before public repo** |
| 4.3 | README: setup, design choices, add courier, assumptions | ✅ | `README.md` |
| 4.4 | Production-quality code (structure, typing, tests) | ✅ | NestJS + TypeScript strict; unit + e2e tests |

---

## 5. Tech Stack

| # | Item | Status | Choice |
|---|------|--------|--------|
| 5.1 | Backend framework | ✅ | NestJS + TypeScript |
| 5.2 | Database | ✅ | PostgreSQL (Supabase) + TypeORM |
| 5.3 | HTTP client for couriers | ✅ | Axios |

---

## 6. Deliverables

| # | Deliverable | Status | Location |
|---|-------------|--------|----------|
| 6.1 | Public Git repository with full source | ❌ | Repo exists locally; **push to GitHub/GitLab is on you** |
| 6.2 | `README.md` — setup, env vars, run, test, add courier | ✅ | `README.md` |
| 6.3 | `DESIGN.md` (1–2 pages) — architecture, pattern, schema, trade-offs | ✅ | `docs/DESIGN.md` |
| 6.4 | Postman collection or curl examples for all endpoints | ✅ | `postman/multi-courier-platform.postman_collection.json` + curl in `README.md` |
| 6.5 | **(Bonus)** Second mock courier adapter | ✅ | `src/couriers/mock/mock.adapter.ts` registered as `"mock"` |

---

## 7. Testing

| # | Test | Status | Command / File |
|---|------|--------|----------------|
| 7.1 | Unit tests | ✅ | `npm test` — registry, status mapper, concurrency |
| 7.2 | E2E tests (unified API + mock courier) | ✅ | `npm run test:e2e` — in-memory SQLite |
| 7.3 | Live UrbaneBolt UAT integration test | ❌ | Requires credentials + real UAT responses |
| 7.4 | Live Supabase connectivity test | ❌ | Requires configured `DATABASE_URL` |

---

## 8. Summary Scorecard

| Category | Done | Partial | Not done |
|----------|------|---------|----------|
| Overview & goals | 3 | 0 | 0 |
| UrbaneBolt API (minimum 4 ops) | 0 | 4 | 0 |
| 3.1 Unified API | 8 | 0 | 0 |
| 3.2 Pluggable architecture | 5 | 0 | 0 |
| 3.3 Persistence | 13 | 0 | 0 |
| 3.4 Bulk processing | 7 | 0 | 0 |
| 3.5 Error handling | 8 | 0 | 0 |
| Non-functional | 3 | 1 | 0 |
| Deliverables | 4 | 0 | 1 |
| Testing | 2 | 0 | 2 |

**Overall:** Assignment requirements are **substantially complete** in code. Remaining work is **operational / verification**, not architecture.

---

## 9. Recommended Actions Before Submission

- [ ] Replace `[YOUR-PASSWORD]` in `.env` and confirm Supabase schema sync (or run migration on direct connection).
- [ ] Set `URBANEBOLT_USERNAME` / `URBANEBOLT_PASSWORD` in `.env`.
- [ ] Run one live UAT flow: create → track → cancel; capture responses and fix mapper if AWB/token fields differ.
- [ ] Redact or remove credentials from `sample_apis.md` before making repo public.
- [ ] Push to public GitHub/GitLab.
- [ ] Smoke-test all endpoints via Postman collection against running server.
- [ ] (Optional) Add `npm run migration:run` for production deployments instead of `synchronize`.

---

## 10. Quick Endpoint Checklist (Manual QA)

| Endpoint | Method | Expected | Tested |
|----------|--------|----------|--------|
| `/health` | GET | 200 `{ status: "ok" }` | ☐ |
| `/api/v1/orders` | POST | 201 + order details (`mock`) | ☐ |
| `/api/v1/orders` | POST | 201 idempotent on same `order_id` | ☐ |
| `/api/v1/orders/:id/track` | GET | 200 + status + history | ☐ |
| `/api/v1/orders/:id/cancel` | POST | 200 + `CANCELLED` | ☐ |
| `/api/v1/orders/bulk` | POST | 202 + `batch_id` | ☐ |
| `/api/v1/batches/:id` | GET | 200 + per-item success/failure | ☐ |
| `/api/v1/orders` | POST | 400 `UNKNOWN_COURIER` | ☐ |
| `/api/v1/orders` | POST | 201/502 with `urbanebolt` (live UAT) | ☐ |

---

*This checklist is for self-review and interviewer walkthrough. Update statuses after manual QA or live UrbaneBolt verification.*
