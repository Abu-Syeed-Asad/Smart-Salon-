import "dotenv/config";
import assert from "node:assert/strict";
import { app } from "../dist/app.js";
import { db } from "../dist/shared/core.js";
import { closeDashboardStreams } from "../dist/modules/dashboard/dashboard.controller.js";
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base = `http://127.0.0.1:${server.address().port}`;
try {
  assert.equal((await fetch(base + "/health/ready")).status, 200);
  const r = await fetch(base + "/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      userId: process.env.ADMIN_USER_ID,
      password: process.env.ADMIN_PASSWORD,
    }),
  });
  assert.equal(r.status, 200);
  const {
    data: { token },
  } = await r.json();
  const me = await fetch(base + "/api/v1/auth/me", {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).data.role, "ADMIN");
  const stream = await fetch(
    base +
      "/api/v1/dashboard/stream?salonId=00000000-0000-4000-8000-000000000000",
    { headers: { authorization: `Bearer ${token}` } },
  );
  assert.equal(stream.status, 200);
  const reader = stream.body.getReader();
  await reader.read();
  closeDashboardStreams();
  assert.equal((await reader.read()).done, true);
  await fetch(base + "/api/v1/auth/logout", {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
  });
  console.log(
    "Development readiness, administrator login/profile/logout and dashboard stream shutdown passed.",
  );
} finally {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  await db.$disconnect();
}
