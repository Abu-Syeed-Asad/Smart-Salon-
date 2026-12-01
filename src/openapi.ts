const id = { type: "string", format: "uuid" };
const jsonBody = (properties: Record<string, unknown>, required: string[] = []) => ({
  required: true,
  content: {
    "application/json": {
      schema: { type: "object", additionalProperties: false, properties, ...(required.length ? { required } : {}) },
    },
  },
});
const string = (description?: string) => ({ type: "string", ...(description ? { description } : {}) });
const uuid = () => ({ type: "string", format: "uuid" });
const operation = (tag: string, summary: string, options: { auth?: boolean; bookingToken?: boolean; body?: unknown; params?: string[]; query?: Record<string, unknown>; success?: string; noContent?: boolean } = {}) => ({
  tags: [tag], summary,
  ...(options.auth ? { security: [{ bearerAuth: [] }] } : options.bookingToken ? { security: [{ bookingToken: [] }] } : {}),
  ...(options.params?.length ? { parameters: options.params.map((name) => ({ name, in: "path", required: true, schema: name.endsWith("Id") || name === "id" ? uuid() : string() })) } : {}),
  ...(options.query ? { parameters: [...(options.params?.map((name) => ({ name, in: "path", required: true, schema: name === "id" ? uuid() : string() })) ?? []), ...Object.entries(options.query).map(([name, schema]) => ({ name, in: "query", required: false, schema }))] } : {}),
  ...(options.body ? { requestBody: options.body } : {}),
  responses: {
    [options.noContent ? "204" : "200"]: { description: options.noContent ? "Operation completed; no response body." : options.success ?? "Successful response", ...(options.noContent ? {} : { content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessResponse" } } } }) },
    "400": { description: "Invalid request or validation failure", content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } } },
    ...(options.auth || options.bookingToken ? { "401": { description: "Authentication required or invalid" } } : {}),
    ...(options.auth || options.bookingToken ? { "403": { description: "Insufficient role or resource access" } } : {}),
    "404": { description: "Resource not found" }, "409": { description: "Conflict with current state or duplicate resource" },
    "429": { description: "Rate limit exceeded" }, "500": { description: "Unexpected server error" },
  },
});

const salonId = { type: "string", format: "uuid" };
const paths: Record<string, Record<string, unknown>> = {
  "/health/live": { get: operation("Health", "Check process liveness") },
  "/health/ready": { get: operation("Health", "Check database readiness") },
  "/api/v1/auth/login": { post: operation("Authentication", "Sign in", { body: jsonBody({ userId: string(), password: string() }, ["userId", "password"]) }) },
  "/api/v1/auth/logout": { post: operation("Authentication", "Sign out and revoke the current session", { auth: true, noContent: true }) },
  "/api/v1/auth/me": { get: operation("Authentication", "Get current profile", { auth: true }), patch: operation("Authentication", "Update current profile", { auth: true, body: jsonBody({ name: string(), phone: string(), password: string() }) }) },
  "/api/v1/auth/forgot-password": { post: operation("Authentication", "Start password recovery", { body: jsonBody({ phone: string() }, ["phone"]) }) },
  "/api/v1/auth/reset-password": { post: operation("Authentication", "Reset password using the SMS code", { body: jsonBody({ phone: string(), code: string(), password: string() }, ["phone", "code", "password"]) }) },
  "/api/v1/auth/change-password": { post: operation("Authentication", "Change current password", { auth: true, noContent: true, body: jsonBody({ oldPassword: string(), password: string() }, ["oldPassword", "password"]) }) },
  "/api/v1/salons": { get: operation("Catalog", "List salons"), post: operation("Catalog", "Create salon", { auth: true, body: jsonBody({ name: string() }, ["name"]) }) },
  "/api/v1/salons/{id}": { patch: operation("Catalog", "Update salon settings", { auth: true, params: ["id"], body: jsonBody({ name: string(), openingTime: string(), closingTime: string(), closedWeekdays: { type: "array", items: { type: "integer", minimum: 0, maximum: 6 } }, advanceDays: { type: "integer" }, dailyCapacity: { type: "integer" } }) }) },
  "/api/v1/salons/{id}/cutters": { get: operation("Catalog", "List salon cutters", { params: ["id"] }) },
  "/api/v1/salons/{id}/services": { get: operation("Catalog", "List salon services", { params: ["id"] }), post: operation("Catalog", "Create salon service", { auth: true, params: ["id"], body: jsonBody({ name: string(), price: string(), minutes: { type: "integer", minimum: 1 }, active: { type: "boolean" } }, ["name", "price", "minutes"]) }) },
  "/api/v1/services/{id}": { patch: operation("Catalog", "Update service", { auth: true, params: ["id"], body: jsonBody({ name: string(), price: string(), minutes: { type: "integer" }, active: { type: "boolean" } }) }), delete: operation("Catalog", "Archive service", { auth: true, params: ["id"], noContent: true }) },
  "/api/v1/staff": { get: operation("Staff", "List staff", { auth: true }), post: operation("Staff", "Create manager or cutter", { auth: true, body: jsonBody({ userId: string(), name: string(), phone: string(), password: string(), role: { type: "string", enum: ["MANAGER", "CUTTER"] }, salonId }, ["userId", "name", "phone", "password", "role", "salonId"]) }) },
  "/api/v1/staff/{id}": { patch: operation("Staff", "Update staff member", { auth: true, params: ["id"], body: jsonBody({ name: string(), phone: string(), available: { type: "boolean" }, active: { type: "boolean" } }) }), delete: operation("Staff", "Deactivate staff member", { auth: true, params: ["id"], noContent: true }) },
  "/api/v1/bookings": { post: operation("Bookings", "Create customer booking", { body: jsonBody({ name: string(), phone: string(), date: { type: "string", format: "date" }, cutterId: uuid(), tickets: { type: "array", minItems: 1, maxItems: 3, items: { type: "object", required: ["personName", "serviceIds"], properties: { personName: string(), serviceIds: { type: "array", items: uuid(), minItems: 1 } } } } }, ["name", "phone", "date", "cutterId", "tickets"]) }) },
  "/api/v1/manual-bookings": { post: operation("Bookings", "Create booking on behalf of a customer", { auth: true, body: jsonBody({ name: string(), phone: string(), date: { type: "string", format: "date" }, cutterId: uuid(), tickets: { type: "array", items: { type: "object" } } }, ["name", "phone", "date", "cutterId", "tickets"]) }) },
  "/api/v1/bookings/{id}": { get: operation("Bookings", "Get booking", { bookingToken: true, params: ["id"] }) },
  "/api/v1/cutters/{id}/queue": { get: operation("Bookings", "Get cutter queue", { params: ["id"], query: { date: { type: "string", format: "date" } } }) },
  "/api/v1/staff/queue": { get: operation("Bookings", "Get current staff queue", { auth: true, query: { date: { type: "string", format: "date" } } }) },
  "/api/v1/tickets/{id}/check-in": { post: operation("Bookings", "Check in ticket", { auth: true, params: ["id"] }) },
  "/api/v1/tickets/{id}/call": { post: operation("Bookings", "Call next ticket", { auth: true, params: ["id"] }) },
  "/api/v1/tickets/{id}/start": { post: operation("Bookings", "Start ticket service", { auth: true, params: ["id"] }) },
  "/api/v1/tickets/{id}/complete": { post: operation("Bookings", "Complete ticket", { auth: true, params: ["id"] }) },
  "/api/v1/tickets/{id}/services": { patch: operation("Bookings", "Update ticket services", { bookingToken: true, params: ["id"], body: jsonBody({ serviceIds: { type: "array", items: uuid(), minItems: 1 } }, ["serviceIds"]) }) },
  "/api/v1/tickets/{id}/services/{serviceId}/complete": { post: operation("Bookings", "Complete one ticket service", { auth: true, params: ["id", "serviceId"] }) },
  "/api/v1/tickets/{id}/cancel": { post: operation("Bookings", "Cancel ticket", { bookingToken: true, params: ["id"] }) },
  "/api/v1/tickets/{id}/transfer-proposals": { post: operation("Transfers", "Propose ticket transfer", { auth: true, params: ["id"], body: jsonBody({ toCutterId: uuid(), reason: string() }, ["toCutterId", "reason"]) }) },
  "/api/v1/transfers/{id}/consent": { post: operation("Transfers", "Accept or reject transfer", { bookingToken: true, params: ["id"], body: jsonBody({ accept: { type: "boolean" } }, ["accept"]) }) },
  "/api/v1/transfers/{id}/execute": { post: operation("Transfers", "Execute accepted transfer", { auth: true, params: ["id"] }) },
  "/api/v1/tickets/{id}/review": { post: operation("Reviews", "Submit customer review", { bookingToken: true, params: ["id"], body: jsonBody({ rating: { type: "integer", minimum: 1, maximum: 5 }, comment: { type: "string", maxLength: 1000 } }, ["rating"]) }) },
  "/api/v1/cutters/{id}/reviews": { get: operation("Reviews", "List cutter reviews", { params: ["id"], query: { page: { type: "integer", minimum: 1 } } }) },
  "/api/v1/dashboard": { get: operation("Dashboard", "Get dashboard snapshot", { auth: true, query: { salonId } }) },
  "/api/v1/dashboard/stream": { get: operation("Dashboard", "Stream dashboard snapshots using Server-Sent Events", { auth: true, query: { salonId }, success: "Long-lived text/event-stream response; each dashboard event contains a JSON snapshot." }) },
  "/api/v1/notifications": { get: operation("Notifications", "List notification outbox", { auth: true }) },
  "/api/v1/notifications/{id}/retry": { post: operation("Notifications", "Retry failed notification", { auth: true, params: ["id"] }) },
  "/api/v1/finance/tickets/{id}/payment": { post: operation("Finance", "Record ticket payment", { auth: true, params: ["id"], body: jsonBody({ method: { type: "string", enum: ["CASH", "BKASH", "NAGAD", "ROCKET"] }, reference: string("Required for mobile banking payments") }, ["method"]) }) },
  "/api/v1/finance/tickets/{id}/invoice": { get: operation("Finance", "Get ticket invoice", { auth: true, params: ["id"] }) },
  "/api/v1/finance/staff/{id}/salary": { patch: operation("Finance", "Set staff monthly salary", { auth: true, params: ["id"], body: jsonBody({ salary: string("Decimal amount") }, ["salary"]) }) },
  "/api/v1/finance/staff/{id}/payouts": { get: operation("Finance", "List staff salary payouts", { auth: true, params: ["id"] }), post: operation("Finance", "Record monthly salary payout", { auth: true, params: ["id"], body: jsonBody({ period: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" }, amount: string("Optional decimal amount") }, ["period"]) }) },
  "/api/v1/finance/expenses": { get: operation("Finance", "List expenses", { auth: true, query: { from: { type: "string", format: "date" }, to: { type: "string", format: "date" }, salonId, page: { type: "integer", minimum: 1 } } }), post: operation("Finance", "Record expense", { auth: true, body: jsonBody({ amount: string(), category: string() }, ["amount", "category"]) }) },
  "/api/v1/finance/payments": { get: operation("Finance", "List recorded payments", { auth: true, query: { from: { type: "string", format: "date" }, to: { type: "string", format: "date" }, salonId, page: { type: "integer", minimum: 1 } } }) },
  "/api/v1/finance/reports": { get: operation("Finance", "Get date-range financial report", { auth: true, query: { from: { type: "string", format: "date" }, to: { type: "string", format: "date" }, salonId } }) },
  "/api/v1/finance/summary": { get: operation("Finance", "Get financial summary", { auth: true, query: { salonId } }) },
  "/api/v1/inventory": { get: operation("Inventory", "List products", { auth: true }), post: operation("Inventory", "Create product", { auth: true, body: jsonBody({ name: string(), unit: string() }, ["name", "unit"]) }) },
  "/api/v1/inventory/{id}": { patch: operation("Inventory", "Update product", { auth: true, params: ["id"], body: jsonBody({ name: string(), lowStockThreshold: string(), active: { type: "boolean" } }) }) },
  "/api/v1/inventory/{id}/movements": { get: operation("Inventory", "List stock movements", { auth: true, params: ["id"], query: { page: { type: "integer", minimum: 1 } } }), post: operation("Inventory", "Record stock movement", { auth: true, params: ["id"], body: jsonBody({ delta: string("Positive adds stock; negative removes stock"), reason: string() }, ["delta", "reason"]) }) },
};

export const openapi = {
  openapi: "3.0.3",
  info: { title: "Smart Salon API", version: "1.0.0", description: "TypeScript Express API for salon bookings, staff, queues, catalog, finance and inventory. All JSON success responses use `{ success, statusCode, message, data }`. Business dates use Asia/Dhaka." },
  servers: [{ url: "/", description: "Current server" }],
  tags: ["Health", "Authentication", "Catalog", "Staff", "Bookings", "Transfers", "Reviews", "Dashboard", "Notifications", "Finance", "Inventory"].map((name) => ({ name })),
  paths,
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "session token", description: "Use the token returned by POST /api/v1/auth/login." },
      bookingToken: { type: "apiKey", in: "header", name: "x-booking-token", description: "Customer token returned when creating a booking; authorizes customer actions on that booking." },
    },
    schemas: {
      SuccessResponse: { type: "object", required: ["success", "statusCode", "message", "data"], properties: { success: { type: "boolean", example: true }, statusCode: { type: "integer", example: 200 }, message: string(), data: { nullable: true, description: "Endpoint-specific result" } } },
      ErrorResponse: { type: "object", required: ["success", "statusCode", "code", "message"], properties: { success: { type: "boolean", example: false }, statusCode: { type: "integer", example: 400 }, code: string(), message: string(), errorSources: { type: "array", items: { type: "object", properties: { path: string(), message: string() } } } } },
    },
  },
};
