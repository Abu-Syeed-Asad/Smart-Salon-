import { mkdirSync, writeFileSync } from "node:fs";
import { openapi } from "../dist/openapi.js";

const variables = {
  baseUrl: "http://localhost:5000",
  authToken: "",
  bookingToken: "",
  adminUserId: "admin",
  adminPassword: "",
  managerUserId: "",
  cutterUserId: "",
  staffPassword: "",
  salonId: "",
  managerId: "",
  cutterId: "",
  anotherCutterId: "",
  serviceId: "",
  bookingId: "",
  ticketId: "",
  transferId: "",
  productId: "",
  notificationId: "",
  bookingDate: "2026-12-01",
  dateFrom: "2026-11-01",
  dateTo: "2026-11-30",
  customerPhone: "01700000002",
};

function pathVariable(name, path) {
  const value = name === "serviceId" ? "serviceId"
    : path.includes("/tickets/") ? "ticketId"
      : path.includes("/bookings/") ? "bookingId"
        : path.includes("/services/") ? "serviceId"
          : path.includes("/salons/") ? "salonId"
            : path.includes("/staff/") ? "cutterId"
              : path.includes("/inventory/") ? "productId"
                : path.includes("/transfers/") ? "transferId"
                  : path.includes("/notifications/") ? "notificationId" : "cutterId";
  return `{{${value}}}`;
}

function sample(schema, key = "") {
  if (!schema) return {};
  if (schema.type === "array") return [sample(schema.items, key)];
  if (schema.type === "object") {
    const result = {};
    for (const [name, property] of Object.entries(schema.properties ?? {})) result[name] = sample(property, name);
    return result;
  }
  if (schema.enum) return schema.enum[0];
  const values = {
    phone: "{{customerPhone}}", userId: "{{adminUserId}}", password: "{{adminPassword}}",
    date: "{{bookingDate}}", salonId: "{{salonId}}", cutterId: "{{cutterId}}",
    serviceIds: ["{{serviceId}}"], toCutterId: "{{anotherCutterId}}",
    personName: "Postman Customer", name: "Postman Test", amount: "500.00",
    price: "500.00", salary: "18000.00", lowStockThreshold: "5.000",
    minutes: 30, rating: 5, accept: true, active: true, available: true,
    closedWeekdays: [], openingTime: "09:00", closingTime: "21:00",
    advanceDays: 30, dailyCapacity: 40, delta: "1.000", period: "2026-11",
    from: "{{dateFrom}}", to: "{{dateTo}}", page: 1, reason: "Postman test",
    category: "Utilities", unit: "bottle", method: "CASH", comment: "Great service",
    code: "123456", oldPassword: "{{adminPassword}}", reference: "POSTMAN-REF-001",
    role: "CUTTER", tickets: [{ personName: "Postman Customer", serviceIds: ["{{serviceId}}"] }],
    period: "2026-11", accept: true,
  };
  if (key in values) return values[key];
  if (schema.format === "uuid") return `{{${key === "id" ? "ticketId" : key}}}`;
  if (["integer", "number"].includes(schema.type)) return schema.minimum ?? 1;
  return "";
}

const folders = new Map();
for (const [path, methods] of Object.entries(openapi.paths)) {
  for (const [method, operation] of Object.entries(methods)) {
    const folderName = operation.tags?.[0] ?? "Other";
    if (!folders.has(folderName)) folders.set(folderName, []);
    const urlPath = path.replace(/\{([^}]+)\}/g, (_, name) => pathVariable(name, path));
    const url = { raw: `{{baseUrl}}${urlPath}`, host: ["{{baseUrl}}"], path: urlPath.split("/").filter(Boolean) };
    const query = (operation.parameters ?? []).filter((p) => p.in === "query").map(({ name }) => ({
      key: name,
      value: ({ date: "{{bookingDate}}", from: "{{dateFrom}}", to: "{{dateTo}}", salonId: "{{salonId}}", page: "1" })[name] ?? "",
    }));
    if (query.length) url.query = query;
    const headers = [];
    let auth;
    if (operation.security?.[0]?.bearerAuth) auth = { type: "bearer", bearer: [{ key: "token", value: "{{authToken}}", type: "string" }] };
    if (operation.security?.[0]?.bookingToken) headers.push({ key: "x-booking-token", value: "{{bookingToken}}", type: "text" });
    if (["/api/v1/tickets/{id}/check-in", "/api/v1/tickets/{id}/cancel", "/api/v1/tickets/{id}/services"].includes(path)) {
      headers.push({ key: "x-booking-token", value: "{{bookingToken}}", type: "text", description: "Use this customer token, or use a MANAGER bearer token." });
      auth = undefined;
    }
    let body;
    const requestSchema = operation.requestBody?.content?.["application/json"]?.schema;
    if (requestSchema) {
      headers.push({ key: "Content-Type", value: "application/json", type: "text" });
      body = { mode: "raw", raw: JSON.stringify(sample(requestSchema), null, 2), options: { raw: { language: "json" } } };
    }
    const scripts = [];
    if (path === "/api/v1/auth/login" && method === "post") scripts.push("try { const d = pm.response.json().data; if (d?.token) pm.collectionVariables.set('authToken', d.token); } catch (e) {}");
    if (path === "/api/v1/bookings" && method === "post") scripts.push("try { const d = pm.response.json().data; if (d?.id) pm.collectionVariables.set('bookingId', d.id); if (d?.accessToken) pm.collectionVariables.set('bookingToken', d.accessToken); if (d?.tickets?.[0]?.id) pm.collectionVariables.set('ticketId', d.tickets[0].id); } catch (e) {}");
    if (path === "/api/v1/salons" && method === "post") scripts.push("try { pm.collectionVariables.set('salonId', pm.response.json().data.id); } catch (e) {}");
    if (path === "/api/v1/salons/{id}/services" && method === "post") scripts.push("try { pm.collectionVariables.set('serviceId', pm.response.json().data.id); } catch (e) {}");
    const item = {
      name: operation.summary ?? `${method.toUpperCase()} ${path}`,
      request: { method: method.toUpperCase(), ...(auth ? { auth } : {}), ...(headers.length ? { header: headers } : {}), url, description: operation.summary ?? "", ...(body ? { body } : {}) },
      response: [],
      ...(scripts.length ? { event: [{ listen: "test", script: { type: "text/javascript", exec: scripts } }] } : {}),
    };
    folders.get(folderName).push(item);
  }
}

const collection = {
  info: {
    _postman_id: "bda2a7d8-9e80-4f34-90bd-8b261c4d9a2e",
    name: "Smart Salon API (TypeScript)",
    description: "Postman collection for the TypeScript Express API. Set the local credentials and use a test database. Login saves authToken; booking creation saves bookingId, bookingToken and ticketId. See README.md for role requirements and stateful request flow.",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  item: [...folders].map(([name, item]) => ({ name, item })),
  variable: Object.entries(variables).map(([key, value]) => ({ key, value, type: "string" })),
  auth: { type: "noauth" },
};

mkdirSync("postman", { recursive: true });
writeFileSync("postman/Smart-Salon-API.postman_collection.json", `${JSON.stringify(collection, null, 2)}\n`);
