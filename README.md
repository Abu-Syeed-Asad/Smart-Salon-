# Smart Salon Backend

Express 5, TypeScript, Prisma 6.19 and PostgreSQL. Node 22 LTS is the deployment target. Business dates and hours use Asia/Dhaka.

## Module structure

Every module in `src/modules` uses the same five files:

```text
modules/booking/
  booking.route.ts       # HTTP methods, validation middleware and controllers
  booking.controller.ts  # catchAsync, authentication, validated inputs, sendResponse
  booking.schema.ts      # Zod body/parameter/query schemas and inferred types
  booking.validation.ts  # Per-endpoint validateRequest middleware
  booking.service.ts     # Business rules, authorization scope and Prisma transactions
```

This structure applies to auth, booking, catalog, dashboard, finance, inventory, notifications, reviews and staff. `app.ts` mounts the route files. Validation middleware parses request data once and stores it separately from Express's read-only query getter. Controllers retrieve typed values with `getValidated` and pass them to services; services accept no Express request/response objects. Common and environment schemas live in `src/schemas`. Shared infrastructure remains under `src/shared` and background jobs remain in `src/worker.ts`.

Finance reports and payouts live in the finance module. Dashboard SSE connection management and stream shutdown belong to `dashboard.controller.ts`, while database snapshots belong to `dashboard.service.ts`. Endpoint URLs and role requirements are retained. JSON responses now use the following standard envelope.

## Responses and error handling

All JSON success responses use `sendResponse`:

```json
{"success":true,"statusCode":200,"message":"Profile retrieved successfully","data":{"id":"..."}}
```

Clients must now read `response.data` (for example, `response.data.token` after login), rather than reading properties at the root. HTTP 204 responses intentionally have no body. SSE `dashboard` events remain stream snapshots, not JSON envelopes.

`catchAsync` forwards synchronous throws and promise rejections to `src/middlewares/errorHandler.ts`. Validation failures report all issues with body/query/params prefixes:

```json
{"success":false,"statusCode":400,"code":"VALIDATION_ERROR","message":"Validation failed","errorSources":[{"path":"body.tickets.0.serviceIds.0","message":"Invalid uuid"}]}
```

Body schemas reject unknown top-level fields, updates require a mutable field, route IDs must be UUIDs, pagination is bounded, and date ranges are validated. Parsed values include normalization, defaults and coercion. Validation runs before controllers; an invalid unauthenticated request may therefore return 400 before authentication runs.

The central handler maps missing records to 404, duplicate/relational/transaction conflicts to 409, unavailable databases to 503, malformed JSON to 400, oversized bodies to 413, unsupported encodings to 415, and throttling to 429. Unknown Prisma codes, invalid ORM calls and unhandled bugs return a sanitized 500. Responses never include SQL, stack traces, credentials or raw exception messages. Errors after headers are sent are delegated to Express instead of attempting another JSON response.

`npm run test:http` runs the HTTP/error/schema tests without a database. `npm test` also runs the PostgreSQL integration suite using the same response contract.

## Local start

The supplied private `.env` uses the isolated Neon branch `dev-salon-backend` and the `salon` schema. The production branch has not been migrated. A random OTP secret and administrator password are generated locally; read them from `.env`, never commit them. `ADMIN_PHONE` is a development placeholder and must be replaced with your number before real password recovery.

```sh
npm ci
npm run db:generate
npm run db:deploy
npm run seed
npm run build
npm start
```

On Windows PowerShell with script execution disabled, use `npm.cmd` instead of `npm`. API: `http://localhost:5000`; readiness: `/health/ready`; liveness: `/health/live`.

## API documentation

Swagger UI is available at `http://localhost:5000/api-docs` and the OpenAPI 3.0 JSON document at `/api-docs/openapi.json`. The reference documents the versioned routes, request shapes, common response envelope, bearer sessions and the `x-booking-token` customer header. Authenticate in Swagger UI with the session token returned by `POST /api/v1/auth/login`. Dashboard streaming uses Server-Sent Events and is documented as a long-lived stream.

For a new checkout, copy `.env.example` to `.env`, run `npm run env:secrets`, and set database URLs and your administrator phone. For local PostgreSQL, `docker compose up -d` starts the database; the example URLs match it. Application traffic uses `DATABASE_URL`; migrations use `DATABASE_URL_UNPOOLED` (direct connection). Keep both on the same database/schema.

`seed` creates the administrator once; rerunning it does not overwrite an existing password or phone. Use authenticated `PATCH /api/v1/auth/me` with your current password to update the seeded phone, or `/auth/change-password` to change your password.

## Implemented behavior

- Staff login, expiring hashed bearer sessions, password change/reset, OTP attempt limits and session revocation. ADMIN manages managers/cutters; MANAGER manages their salon's cutters; CUTTER serves only assigned tickets. Staff are deactivated, preserving accounting history; unresolved bookings prevent deactivation.
- Single and family bookings (one to three tickets), normalized Bangladesh phone numbers, a three-ticket daily customer quota across salons, serializable transactions and unique queue serials. Cancellation does not restore the customer quota.
- Advance booking windows, salon opening/closing hours, closed weekdays, daily ticket capacity per cutter, and remaining service-minute capacity. No appointment time slots: advance bookings reserve a place in that date's queue.
- Service CRUD with soft archive, price/duration snapshots, customer modifications before service and manager modifications during service. A performed service cannot be removed.
- Queue ETA calculated from current work. Only the assigned cutter starts/completes a ticket; serving follows serial order and working hours. Database constraints permit only one serving ticket per cutter.
- Manager-only transfer proposals, explicit booking-token customer consent, target capacity checks and new queue serial allocation. Transfer execution resets a prior call timer.
- Full payment recording after completion, unique ticket payments and unique mobile payment references, invoices, expenses, monthly salary configuration, one payout per staff/month, payout history and date-filtered reports. `netCashFlow` means receipts minus expenses and salary payouts recorded within the same period; it is not accrual accounting profit.
- Inventory products, archive/rename/low-stock threshold, stock movement history and concurrent overdraft protection. Inventory movements are explicit; product purchase costs should also be recorded as expenses when reporting cash flow.
- Automatic no-show worker with configurable grace period. A staff member calls only the next ticket when the cutter is free; the timer starts from this explicit call. A checked-in customer is protected from same-day automatic no-show. Unserved tickets on past dates expire. Quotas are not refunded.
- Staff dashboard JSON and authenticated server-sent events (SSE), refreshed from the database every five seconds. No browser UI is included. Streams recheck session validity, cap connections per staff member and close after 30 minutes; clients reconnect.
- One review/rating per completed ticket, verified by its booking token; paginated public ratings expose no customer phone or name.
- Durable booking/cancellation/call/completion/transfer/payment/no-show SMS outbox, retry backoff, worker leases and admin failure retry. Twilio and a generic HTTP adapter are supported. Password reset SMS is synchronous and expires after five minutes.

## API reference

All paths below start with `/api/v1`. Send JSON. Staff authentication: `Authorization: Bearer <token>`. Customer ownership: `x-booking-token: <accessToken>`. Booking access tokens are returned once and stored only as hashes. Keep them in the customer client; do not put them in query parameters or logs.

| Method | Path | Access / body |
| --- | --- | --- |
| POST | `/auth/login` | `{userId,password}` |
| GET / PATCH | `/auth/me` | Staff; PATCH `{name?,phone?,password}` (current password) |
| POST | `/auth/logout` | Staff |
| POST | `/auth/forgot-password` | `{phone}`; generic response |
| POST | `/auth/reset-password` | `{phone,code,password}` |
| POST | `/auth/change-password` | Staff; `{oldPassword,password}` |
| GET / POST | `/salons` | Public list / ADMIN create `{name}` |
| PATCH | `/salons/:id` | ADMIN or own MANAGER; `{name?,openingTime?,closingTime?,closedWeekdays?,advanceDays?,dailyCapacity?}` |
| GET / POST | `/staff` | ADMIN/MANAGER; create `{userId,name,phone,password,role,salonId}` |
| PATCH / DELETE | `/staff/:id` | ADMIN/MANAGER; PATCH `{name?,phone?,active?,available?}` |
| GET / POST | `/salons/:id/services` | Public list / ADMIN or own MANAGER create `{name,price,minutes}` |
| PATCH / DELETE | `/services/:id` | ADMIN or own MANAGER; PATCH `{name?,price?,minutes?,active?}` |
| GET | `/salons/:id/cutters` | Public |
| GET | `/cutters/:id/queue?date=YYYY-MM-DD` | Public aggregate ETA |
| POST | `/bookings` | Booking body below |
| POST | `/manual-bookings` | MANAGER, same booking body |
| GET | `/bookings/:id` | Booking token; includes queue ETA, lines, transfers, payment |
| PATCH | `/tickets/:id/services` | Owner before serving / MANAGER during serving; `{serviceIds:[UUID]}` |
| POST | `/tickets/:id/cancel` | Owner or MANAGER |
| POST | `/tickets/:id/check-in` | Owner or MANAGER, today only |
| POST | `/tickets/:id/call` | Assigned CUTTER or own MANAGER, head of queue |
| GET | `/staff/queue?date=YYYY-MM-DD` | MANAGER/CUTTER |
| POST | `/tickets/:id/start` | Assigned CUTTER |
| POST | `/tickets/:id/services/:serviceId/complete` | Assigned CUTTER, serving ticket |
| POST | `/tickets/:id/complete` | Assigned CUTTER |
| POST | `/tickets/:id/transfer-proposals` | MANAGER; `{toCutterId,reason}` |
| POST | `/transfers/:id/consent` | Booking token; `{accept:true}` or false |
| POST | `/transfers/:id/execute` | MANAGER after accepted consent |
| POST | `/finance/tickets/:id/payment` | MANAGER; `{method:"CASH"}` or `{method:"BKASH",reference:"..."}`; NAGAD/ROCKET also supported |
| GET | `/finance/tickets/:id/invoice` | ADMIN or own MANAGER |
| PATCH | `/finance/staff/:id/salary` | ADMIN; `{salary:"18000.00"}` |
| GET / POST | `/finance/staff/:id/payouts` | ADMIN or own MANAGER; POST `{period:"2026-11",amount?:"18000.00"}` |
| GET / POST | `/finance/expenses` | Scoped list / MANAGER create `{amount:"500.00",category:"Electricity"}` |
| GET | `/finance/payments` | ADMIN/MANAGER; `from`, `to`, `page`; ADMIN supplies `salonId` |
| GET | `/finance/reports` | ADMIN/MANAGER; inclusive `from`/`to` dates, default current month; ADMIN supplies `salonId` |
| GET | `/finance/summary` | Lifetime figures; ADMIN supplies `salonId` |
| GET / POST | `/inventory` | MANAGER; POST `{name,unit}` |
| PATCH | `/inventory/:id` | MANAGER; `{name?,lowStockThreshold?:"100",active?}` |
| GET / POST | `/inventory/:id/movements` | MANAGER; POST `{delta:"-50",reason:"Consumption"}`; GET `page` |
| POST | `/tickets/:id/review` | Booking token; completed ticket; `{rating:5,comment:"..."}` |
| GET | `/cutters/:id/reviews?page=1` | Public aggregate and reviews |
| GET | `/dashboard` or `/dashboard/stream` | Staff; ADMIN supplies `salonId` |
| GET | `/notifications` | ADMIN, redacted delivery metadata |
| POST | `/notifications/:id/retry` | ADMIN, FAILED messages only |

### Postman examples

An importable collection is at `Server/postman/Smart-Salon-API.postman_collection.json` (in Postman choose **Import → File**). It includes all API routes grouped by feature, request body examples, auth headers, and collection variables. Login stores its session in `authToken`; booking creation stores the returned booking and ticket IDs plus `bookingToken`. To regenerate it after changing the OpenAPI routes, run `npm run postman:generate` from `Server`.

Start the API locally and create the database schema first (`npm run db:deploy`,
`npm run seed`, then `npm run dev`). Create a Postman environment with these
variables:

| Variable | Example value |
| --- | --- |
| `baseUrl` | `http://localhost:5000` |
| `adminUserId` | `admin` (or your `ADMIN_USER_ID`) |
| `adminPassword` | The local `ADMIN_PASSWORD` from `.env` |
| `managerUserId`, `cutterUserId` | The unique `userId` values used when creating each staff account |
| `staffPassword` | `PostmanDemo-2026!` (for local test accounts only) |
| `adminToken`, `managerToken`, `cutterToken` | Copy `data.token` from each login response |
| `salonId`, `managerId`, `cutterId`, `anotherCutterId`, `serviceId` | Copy `data.id` from the create response |
| `bookingId`, `bookingToken`, `ticketId` | Copy from the booking response: `data.id`, `data.accessToken`, `data.tickets[0].id` |
| `transferId`, `productId`, `notificationId` | Copy the matching `data.id` from a response |
| `bookingDate` | A valid `YYYY-MM-DD` date when the salon is open and has capacity |
| `dateFrom`, `dateTo` | Valid inclusive dates, e.g. `2026-11-01` and `2026-11-27` |

Use `{{baseUrl}}` in every URL. For staff-only requests, select **Authorization
→ Bearer Token** and enter the matching `{{adminToken}}`, `{{managerToken}}` or
`{{cutterToken}}`. Customer-owned booking requests use the
`x-booking-token: {{bookingToken}}` header. Set `Content-Type: application/json`
for JSON bodies. Replace variables with IDs returned by your running database;
example UUIDs will not identify existing records. Use a test database and phone
numbers you control.

The examples below include every application endpoint. For requests marked
“No body,” choose **Body → none** in Postman.

#### Health

- `GET {{baseUrl}}/health/live` — no auth or body.
- `GET {{baseUrl}}/health/ready` — no auth or body; requires a reachable database.

#### Authentication

- `POST {{baseUrl}}/api/v1/auth/login` — `{"userId":"{{adminUserId}}","password":"{{adminPassword}}"}`
- To get the manager and cutter tokens, use the same login endpoint with `{"userId":"{{managerUserId}}","password":"{{staffPassword}}"}` and `{"userId":"{{cutterUserId}}","password":"{{staffPassword}}"}`.
- `GET {{baseUrl}}/api/v1/auth/me` — Bearer `{{adminToken}}`; no body.
- `PATCH {{baseUrl}}/api/v1/auth/me` — Bearer token; `{"name":"Postman Admin","password":"{{adminPassword}}"}`
- `POST {{baseUrl}}/api/v1/auth/logout` — Bearer token; no body (204 response).
- `POST {{baseUrl}}/api/v1/auth/forgot-password` — `{"phone":"01700000000"}`
- `POST {{baseUrl}}/api/v1/auth/reset-password` — `{"phone":"01700000000","code":"123456","password":"PostmanDemo-2026!"}`. Replace `123456` with the actual six-digit code delivered to the phone.
- `POST {{baseUrl}}/api/v1/auth/change-password` — Bearer token; `{"oldPassword":"{{adminPassword}}","password":"PostmanDemo-2026!"}`. Update the environment password after changing it.

Password recovery requires an SMS provider that delivers the code. With
`SMS_MODE=mock`, the request can be tested, but no SMS is sent and the sample
code will not work.

#### Salons, services and cutters

- `GET {{baseUrl}}/api/v1/salons` — public; no body.
- `POST {{baseUrl}}/api/v1/salons` — ADMIN Bearer token; `{"name":"Postman Test Salon"}`.
- `PATCH {{baseUrl}}/api/v1/salons/{{salonId}}` — ADMIN or assigned MANAGER; `{"name":"Postman Test Salon","openingTime":"09:00","closingTime":"21:00","closedWeekdays":[],"advanceDays":30,"dailyCapacity":40}`.
- `GET {{baseUrl}}/api/v1/salons/{{salonId}}/cutters` — public; no body.
- `GET {{baseUrl}}/api/v1/salons/{{salonId}}/services` — public; no body.
- `POST {{baseUrl}}/api/v1/salons/{{salonId}}/services` — ADMIN or assigned MANAGER; `{"name":"Basic Haircut","price":"500.00","minutes":30,"active":true}`.
- `PATCH {{baseUrl}}/api/v1/services/{{serviceId}}` — ADMIN or assigned MANAGER; `{"price":"550.00","minutes":35}`.
- `DELETE {{baseUrl}}/api/v1/services/{{serviceId}}` — ADMIN or assigned MANAGER; no body. This archives the service.

#### Staff

- `GET {{baseUrl}}/api/v1/staff` — ADMIN or MANAGER Bearer token; no body.
- `POST {{baseUrl}}/api/v1/staff` — ADMIN or MANAGER Bearer token (MANAGER may create only CUTTERs). Create a manager with `{"userId":"postman-manager","name":"Postman Manager","phone":"01700000001","password":"PostmanDemo-2026!","role":"MANAGER","salonId":"{{salonId}}"}`. To create a cutter, use a unique `userId` and phone and set `"role":"CUTTER"`.
- `PATCH {{baseUrl}}/api/v1/staff/{{cutterId}}` — ADMIN or assigned MANAGER; `{"name":"Updated Cutter","available":true}`.
- `DELETE {{baseUrl}}/api/v1/staff/{{cutterId}}` — ADMIN or assigned MANAGER; no body. This deactivates the staff member.

#### Bookings and queue

- `POST {{baseUrl}}/api/v1/bookings` — public; `{"name":"Postman Customer","phone":"01700000002","date":"{{bookingDate}}","cutterId":"{{cutterId}}","tickets":[{"personName":"Postman Customer","serviceIds":["{{serviceId}}"]}]}`
- `POST {{baseUrl}}/api/v1/manual-bookings` — MANAGER Bearer token; use the same body as `POST /bookings`.
- `GET {{baseUrl}}/api/v1/bookings/{{bookingId}}` — `x-booking-token: {{bookingToken}}`; no body.
- `GET {{baseUrl}}/api/v1/cutters/{{cutterId}}/queue?date={{bookingDate}}` — public; no body.
- `GET {{baseUrl}}/api/v1/staff/queue?date={{bookingDate}}` — MANAGER or CUTTER Bearer token; no body.
- `POST {{baseUrl}}/api/v1/tickets/{{ticketId}}/check-in` — customer booking-token header, or MANAGER Bearer token; no body. Check-in is for today only.
- `PATCH {{baseUrl}}/api/v1/tickets/{{ticketId}}/services` — `x-booking-token` before serving, or MANAGER Bearer token while serving; `{"serviceIds":["{{serviceId}}"]}`.
- `POST {{baseUrl}}/api/v1/tickets/{{ticketId}}/cancel` — customer booking-token header, or MANAGER Bearer token; no body.
- `POST {{baseUrl}}/api/v1/tickets/{{ticketId}}/call` — assigned CUTTER or own MANAGER Bearer token; no body. The ticket must be next in the queue.
- `POST {{baseUrl}}/api/v1/tickets/{{ticketId}}/start` — assigned CUTTER Bearer token; no body. Call the ticket first.
- `POST {{baseUrl}}/api/v1/tickets/{{ticketId}}/services/{{serviceId}}/complete` — assigned CUTTER Bearer token; no body.
- `POST {{baseUrl}}/api/v1/tickets/{{ticketId}}/complete` — assigned CUTTER Bearer token; no body. Complete the ticket's services first.
- `POST {{baseUrl}}/api/v1/tickets/{{ticketId}}/transfer-proposals` — MANAGER Bearer token; `{"toCutterId":"{{anotherCutterId}}","reason":"Schedule adjustment"}`. Use a separate eligible waiting ticket and include `x-booking-token: {{bookingToken}}` when acting for its customer.
- `POST {{baseUrl}}/api/v1/transfers/{{transferId}}/consent` — `x-booking-token: {{bookingToken}}`; `{"accept":true}`.
- `POST {{baseUrl}}/api/v1/transfers/{{transferId}}/execute` — MANAGER Bearer token; no body. Execute after the customer accepts.

Use a future/current date within the salon's booking window, on an open day, and
when the cutter has capacity. To test call/start/complete, `bookingDate` must be
today and the request must be during salon working hours. A customer can book
at most three tickets per day; use a different phone or date for additional
booking tests.

#### Finance

- `POST {{baseUrl}}/api/v1/finance/tickets/{{ticketId}}/payment` — MANAGER Bearer token, after ticket completion; `{"method":"BKASH","reference":"POSTMAN-REF-001"}`. Use a unique reference; for cash use `{"method":"CASH"}`.
- `GET {{baseUrl}}/api/v1/finance/tickets/{{ticketId}}/invoice` — ADMIN or assigned MANAGER Bearer token; no body.
- `PATCH {{baseUrl}}/api/v1/finance/staff/{{cutterId}}/salary` — ADMIN Bearer token; `{"salary":"18000.00"}`.
- `POST {{baseUrl}}/api/v1/finance/staff/{{cutterId}}/payouts` — ADMIN or assigned MANAGER Bearer token; `{"period":"2026-11","amount":"18000.00"}`. Use the current `YYYY-MM` and only create one payout per staff member per month.
- `GET {{baseUrl}}/api/v1/finance/staff/{{cutterId}}/payouts` — ADMIN or assigned MANAGER Bearer token; no body.
- `GET {{baseUrl}}/api/v1/finance/expenses?from={{dateFrom}}&to={{dateTo}}&page=1` — ADMIN or MANAGER Bearer token; add `&salonId={{salonId}}` for ADMIN.
- `POST {{baseUrl}}/api/v1/finance/expenses` — MANAGER Bearer token; `{"amount":"500.00","category":"Utilities"}`.
- `GET {{baseUrl}}/api/v1/finance/payments?from={{dateFrom}}&to={{dateTo}}&page=1` — ADMIN or MANAGER Bearer token; ADMIN adds `&salonId={{salonId}}`.
- `GET {{baseUrl}}/api/v1/finance/reports?from={{dateFrom}}&to={{dateTo}}` — ADMIN or MANAGER Bearer token; ADMIN adds `&salonId={{salonId}}`.
- `GET {{baseUrl}}/api/v1/finance/summary` — ADMIN or MANAGER Bearer token; ADMIN adds `?salonId={{salonId}}`.

#### Inventory

- `GET {{baseUrl}}/api/v1/inventory` — MANAGER Bearer token; no body.
- `POST {{baseUrl}}/api/v1/inventory` — MANAGER Bearer token; `{"name":"Shampoo","unit":"bottle"}`.
- `PATCH {{baseUrl}}/api/v1/inventory/{{productId}}` — MANAGER Bearer token; `{"name":"Shampoo","lowStockThreshold":"5.000","active":true}`.
- `GET {{baseUrl}}/api/v1/inventory/{{productId}}/movements?page=1` — MANAGER Bearer token; no body.
- `POST {{baseUrl}}/api/v1/inventory/{{productId}}/movements` — MANAGER Bearer token; `{"delta":"-1.000","reason":"Test usage"}`. Use a positive delta to add stock.

#### Reviews, dashboard and notifications

- `POST {{baseUrl}}/api/v1/tickets/{{ticketId}}/review` — `x-booking-token: {{bookingToken}}`, after completion; `{"rating":5,"comment":"Great service!"}`.
- `GET {{baseUrl}}/api/v1/cutters/{{cutterId}}/reviews?page=1` — public; no body.
- `GET {{baseUrl}}/api/v1/dashboard` — staff Bearer token; ADMIN adds `?salonId={{salonId}}`.
- `GET {{baseUrl}}/api/v1/dashboard/stream` — staff Bearer token; ADMIN adds `?salonId={{salonId}}`. This is a long-lived SSE response; use `/dashboard` for a normal Postman response.
- `GET {{baseUrl}}/api/v1/notifications` — ADMIN Bearer token; no body.
- `POST {{baseUrl}}/api/v1/notifications/{{notificationId}}/retry` — ADMIN Bearer token; no body. The notification must have FAILED status.

For an end-to-end ticket lifecycle, create a salon, create an available cutter
and service, create a booking, then call and start its ticket as that cutter,
complete its service and ticket, and finally test payment and review. Transfer
and notification-retry requests have their own state requirements as noted
above.

Prices/quantities use decimal strings, not floating-point arithmetic. `closedWeekdays` uses Sunday=0 through Saturday=6. Default salon hours are 09:00-21:00, advance window 30 days, capacity 40 issued tickets per cutter/day. Operating-hour changes affect new bookings; they do not automatically reschedule existing ones.

For browser SSE use streaming `fetch` with the Authorization header (native EventSource cannot add it). Events are named `dashboard`, with JSON snapshots. Reverse proxies must disable response buffering and support long HTTP streams.

## Twilio SMS configuration

The requested provider is Twilio. Set these private `.env` values:

```dotenv
SMS_MODE=twilio
TWILIO_ACCOUNT_SID=your-account-sid
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_FROM=your-enabled-sender-number
```

`SMS_MODE=mock` is the current development setting. It sends nothing, marks outbox records `MOCKED`, and never prints OTPs. Twilio credentials are intentionally blank until supplied. Configure your actual administrator phone before real password reset. The adapter follows the [Twilio Messages API](https://www.twilio.com/docs/messaging/api/message-resource).

Outbox `SENT` means the provider accepted the request; handset delivery is not verified. Twilio acceptance IDs are recorded. Retries provide at-least-once submission: a network timeout after provider acceptance can cause duplicate SMS. No delivery callback endpoint is claimed. The generic HTTP mode expects `POST {to,message}`, Bearer auth and accepts an `Idempotency-Key`; use it only with a gateway implementing that contract.

## Tests and migrations

Prisma definitions are split by model and enum:

```text
prisma/
  schema.prisma              # Generator and datasource only
  models/                    # 20 files: staff.prisma, booking.prisma, etc.
  enums/                     # role.prisma, status.prisma, consent.prisma, method.prisma
  migrations/                # Existing migration history
prisma.config.ts             # Schema folder and migration directory configuration
```

The layout follows [Prisma 6 multi-file schema configuration](https://www.prisma.io/docs/orm/v6/prisma-schema/overview/location). Model names, fields, relations and indexes are unchanged; the pre/post split schema diff is empty. No new database migration is needed for this file reorganization. Prisma commands and the Docker image load the entire `prisma` directory through `prisma.config.ts`.

```sh
npm run check
```

This generates Prisma Client, checks types, builds and runs HTTP integration tests against real PostgreSQL. Each run creates a randomly named `salon_test_*` schema, deploys both migrations, uses synthetic data, and removes only that schema in `finally`. Never configure tests against production; the runner rejects `NODE_ENV=production`. Interrupted test processes may leave their isolated schema for later cleanup.

Coverage includes authentication/roles, staff management, family/manual bookings, concurrent quotas, advance limits, service snapshots and completion, transfer consent, payments and duplicate protection, inventory, payouts/reports, no-show grace/check-in, review ownership, dashboard/SSE, OTP/session revocation, and mocked Twilio/retry behavior. Real Twilio delivery and Docker image execution require their external services.

The committed migrations create the complete schema and add financial/queue constraints. Use `npm run db:deploy` for deployment; `db:migrate` is for developing later migrations on a separate development database. The configuration deliberately stays on Prisma 6's [directUrl migration setup](https://www.prisma.io/docs/orm/v6/reference/prisma-config-reference).

## Production deployment

Hosting selection is pending. Dockerfile, production Compose, health checks, graceful shutdown and `../.github/workflows/backend.yml` are supplied. The CI workflow uses the workspace root as repository root and runs the backend checks inside `Server`.

Before starting the production container, provide production database URLs, `NODE_ENV=production`, HTTPS `CORS_ORIGIN`/`PUBLIC_BASE_URL`, real Twilio credentials and your administrator phone. Set `TRUST_PROXY` to the actual trusted reverse-proxy hop count (0 for direct access). Production startup rejects mock SMS or HTTP origins. Use a TLS reverse proxy in front of port 5000.

```sh
docker compose -f compose.production.yaml build
docker compose -f compose.production.yaml run --rm api npm run db:deploy
docker compose -f compose.production.yaml run --rm api node dist/seed.js
docker compose -f compose.production.yaml up -d
```

Keep one API instance initially: request rate limits and stream connection limits are process-local. No-show transactions and SMS leases tolerate multiple workers, but horizontal scaling needs shared rate limits. Schedule database backups and monitor `/health/ready` plus failed notifications in your chosen host.

The original `.env.example` contained real credentials. Its original content was preserved only in the ignored `.env.legacy` backup, and the example now contains placeholders. Rotate the previously exposed database, OAuth, SMTP and payment credentials in their respective providers. `.env*` files are excluded from Git and Docker builds except the safe example.

## Remaining external steps and scope

- Supply Twilio credentials and validate delivery to an authorized test phone.
- Choose the production host/domain and configure TLS/secrets; public deployment has not occurred.
- Payments record staff-confirmed cash/mobile transactions. Automatic payment-gateway verification, refunds, discounts and commissions are separate features.
- Customers use booking tokens rather than accounts or phone OTP. There is no booking-token recovery flow; phone quotas alone do not verify phone ownership.
- No attendance/leave calendar, appointment time slots, automatic inventory deductions or frontend is included.
