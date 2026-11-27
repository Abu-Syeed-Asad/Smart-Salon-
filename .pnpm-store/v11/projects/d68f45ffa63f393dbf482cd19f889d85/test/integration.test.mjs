import test from "node:test";
import assert from "node:assert/strict";
import { app } from "../dist/app.js";
import {
  db,
  passwordHash,
  today,
  otpHash,
  verifyPassword,
} from "../dist/shared/core.js";
import { processNoShows, processNotifications } from "../dist/worker.js";
import { env } from "../dist/shared/config.js";
import { sendSms } from "../dist/shared/notifications.js";

test("salon backend integration", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    await db.$disconnect();
  });
  const password = "Integration-password-42";
  const salon = await db.salon.create({
    data: { name: "Test salon", openingTime: "00:00", closingTime: "23:59" },
  });
  const other = await db.salon.create({ data: { name: "Other salon" } });
  async function staff(userId, role, salonId, phone) {
    return db.staff.create({
      data: {
        userId,
        name: userId,
        phone,
        passwordHash: passwordHash(password),
        role,
        salonId,
      },
    });
  }
  const admin = await staff("test-admin", "ADMIN", null, "+8801700000001");
  const manager = await staff(
    "test-manager",
    "MANAGER",
    salon.id,
    "+8801700000002",
  );
  const cutter = await staff(
    "test-cutter",
    "CUTTER",
    salon.id,
    "+8801700000003",
  );
  const cutter2 = await staff(
    "test-cutter2",
    "CUTTER",
    salon.id,
    "+8801700000004",
  );
  const outsider = await staff(
    "test-outsider",
    "MANAGER",
    other.id,
    "+8801700000005",
  );
  const service = await db.service.create({
    data: { salonId: salon.id, name: "Haircut", price: "200", minutes: 10 },
  });
  const service2 = await db.service.create({
    data: { salonId: salon.id, name: "Shave", price: "100", minutes: 5 },
  });
  const tokens = {};
  async function request(method, path, body, auth, expected = 200) {
    const headers = { "content-type": "application/json" };
    if (auth?.token) headers.authorization = `Bearer ${auth.token}`;
    if (auth?.booking) headers["x-booking-token"] = auth.booking;
    const r = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await r.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    assert.equal(r.status, expected, `${method} ${path}: ${text}`);
    if (expected === 204) {
      assert.equal(text, "");
      return;
    }
    assert.equal(data.success, expected < 400);
    assert.equal(data.statusCode, expected);
    assert.equal(typeof data.message, "string");
    if (expected >= 400) {
      assert.equal(typeof data.code, "string");
      assert.ok(Array.isArray(data.errorSources));
      return data;
    }
    assert.ok(Object.hasOwn(data, "data"));
    return data.data;
  }
  for (const u of [admin, manager, cutter, cutter2, outsider])
    tokens[u.userId] = (
      await request("POST", "/auth/login", { userId: u.userId, password })
    ).token;
  const a = { token: tokens[admin.userId] },
    m = { token: tokens[manager.userId] },
    c = { token: tokens[cutter.userId] },
    c2 = { token: tokens[cutter2.userId] },
    o = { token: tokens[outsider.userId] };
  const tomorrow = new Date(+new Date(today() + "T00:00:00Z") + 86400000)
    .toISOString()
    .slice(0, 10);
  let phoneSerial = 100;
  function body(count = 1, date = tomorrow) {
    return {
      name: "Customer",
      phone: `+88017${String(phoneSerial++).padStart(8, "0")}`,
      date,
      cutterId: cutter.id,
      tickets: Array.from({ length: count }, (_, i) => ({
        personName: `Person ${i + 1}`,
        serviceIds: [service.id],
      })),
    };
  }
  let family, live;

  await t.test(
    "mounted routes validate inputs and return structured errors",
    async () => {
      const invalid = await request(
        "GET",
        "/cutters/not-a-uuid/queue?date=invalid",
        undefined,
        undefined,
        400,
      );
      assert.equal(invalid.code, "VALIDATION_ERROR");
      assert.ok(invalid.errorSources.some((e) => e.path === "params.id"));
      assert.ok(invalid.errorSources.some((e) => e.path === "query.date"));
      const empty = await request(
        "PATCH",
        `/services/${service.id}`,
        {},
        m,
        400,
      );
      assert.ok(empty.errorSources.some((e) => e.path === "body"));
      await request("GET", "/not-a-route", undefined, undefined, 404);
      await request(
        "POST",
        `/finance/staff/${cutter.id}/payouts`,
        { period: today().slice(0, 7), amount: "not-money" },
        m,
        400,
      );
    },
  );

  await t.test("staff CRUD, deactivation and session revocation", async () => {
    const data = {
      userId: "temporary-cutter",
      name: "Temporary",
      phone: "+8801700000006",
      password,
      role: "CUTTER",
      salonId: salon.id,
    };
    const u = await request("POST", "/staff", data, m, 201);
    const login = await request("POST", "/auth/login", {
      userId: data.userId,
      password,
    });
    await request("PATCH", `/staff/${u.id}`, { name: "Renamed" }, m);
    await request("PATCH", `/staff/${u.id}`, { available: false }, o, 403);
    await request("DELETE", `/staff/${u.id}`, undefined, m, 204);
    await request(
      "GET",
      "/staff/queue",
      undefined,
      { token: login.token },
      401,
    );
    await request("PATCH", `/staff/${u.id}`, { active: true }, m);
    await request(
      "GET",
      "/staff/queue",
      undefined,
      { token: login.token },
      401,
    );
    await request(
      "POST",
      "/staff",
      {
        ...data,
        userId: "forbidden-manager",
        phone: "+8801700000007",
        role: "MANAGER",
      },
      m,
      403,
    );
  });

  await t.test("manual booking and service catalog changes", async () => {
    const b = { ...body(), cutterId: cutter2.id };
    await request("POST", "/manual-bookings", b, c, 403);
    const created = await request("POST", "/manual-bookings", b, m, 201);
    await request(
      "POST",
      `/tickets/${created.tickets[0].id}/cancel`,
      {},
      m,
      204,
    );
    const s = await request(
      "POST",
      `/salons/${salon.id}/services`,
      { name: "Temporary service", price: "80", minutes: 5 },
      m,
      201,
    );
    await request("PATCH", `/services/${s.id}`, { price: "90" }, m);
    await request("DELETE", `/services/${s.id}`, undefined, m, 204);
    const listed = await request("GET", `/salons/${salon.id}/services`);
    assert.ok(!listed.some((x) => x.id === s.id));
  });

  await t.test(
    "Twilio request contract and failure handling without sending SMS",
    async () => {
      const saved = { ...env },
        fetchOriginal = globalThis.fetch;
      try {
        Object.assign(env, {
          SMS_MODE: "twilio",
          TWILIO_ACCOUNT_SID: "ACtest",
          TWILIO_AUTH_TOKEN: "test-token",
          TWILIO_FROM: "+15005550006",
        });
        globalThis.fetch = async (url, options) => {
          assert.equal(
            url,
            "https://api.twilio.com/2010-04-01/Accounts/ACtest/Messages.json",
          );
          assert.equal(
            new URLSearchParams(options.body).get("To"),
            "+8801700000000",
          );
          assert.equal(
            new URLSearchParams(options.body).get("Body"),
            "Test message",
          );
          assert.equal(
            options.headers.authorization,
            "Basic " + Buffer.from("ACtest:test-token").toString("base64"),
          );
          return new Response(JSON.stringify({ sid: "SMtest" }), {
            status: 201,
          });
        };
        assert.equal(await sendSms("+8801700000000", "Test message"), "SMtest");
        globalThis.fetch = async () => new Response("{}", { status: 503 });
        await assert.rejects(
          () => sendSms("+8801700000000", "Test message"),
          /HTTP 503/,
        );
      } finally {
        Object.assign(env, saved);
        globalThis.fetch = fetchOriginal;
      }
    },
  );

  await t.test(
    "outbox retries, terminal failures and admin retry",
    async () => {
      const saved = { ...env },
        fetchOriginal = globalThis.fetch;
      const n = await db.notification.create({
        data: {
          dedupeKey: "failure-test",
          to: "+8801700000000",
          message: "Test",
        },
      });
      try {
        env.SMS_MODE = "http";
        env.SMS_API_URL = "https://sms.example.test";
        env.SMS_API_KEY = "test";
        globalThis.fetch = async () => new Response("{}", { status: 503 });
        await processNotifications();
        const failed = await db.notification.findUnique({
          where: { id: n.id },
        });
        assert.equal(failed.status, "PENDING");
        assert.equal(failed.attempts, 1);
        assert.ok(failed.nextAttemptAt > new Date());
        await db.notification.update({
          where: { id: n.id },
          data: {
            attempts: env.SMS_MAX_ATTEMPTS - 1,
            nextAttemptAt: new Date(0),
          },
        });
        await processNotifications();
        assert.equal(
          (await db.notification.findUnique({ where: { id: n.id } })).status,
          "FAILED",
        );
      } finally {
        Object.assign(env, saved);
        globalThis.fetch = fetchOriginal;
      }
      await request("POST", `/notifications/${n.id}/retry`, {}, a, 204);
      await processNotifications();
      assert.equal(
        (await db.notification.findUnique({ where: { id: n.id } })).status,
        "MOCKED",
      );
    },
  );

  await t.test("authentication and role/salon authorization", async () => {
    await request(
      "POST",
      "/auth/login",
      { userId: "test-admin", password: "wrong" },
      undefined,
      401,
    );
    await request("GET", "/staff", undefined, undefined, 401);
    await request("GET", "/staff", undefined, c, 403);
    await request("PATCH", `/services/${service.id}`, { price: "900" }, o, 403);
    assert.equal(verifyPassword("x", "broken"), false);
    const listed = await request("GET", "/staff", undefined, m);
    assert.ok(listed.every((x) => !("passwordHash" in x)));
  });
  await t.test(
    "family booking, ownership, quota and cancellation",
    async () => {
      const b = body(3);
      family = await request("POST", "/bookings", b, undefined, 201);
      assert.equal(family.tickets.length, 3);
      assert.equal(new Set(family.tickets.map((x) => x.serial)).size, 3);
      await request(
        "POST",
        "/bookings",
        { ...b, tickets: b.tickets.slice(0, 1) },
        undefined,
        409,
      );
      await request(
        "GET",
        `/bookings/${family.id}`,
        undefined,
        { booking: "incorrect" },
        404,
      );
      await request("GET", `/bookings/${family.id}`, undefined, {
        booking: family.accessToken,
      });
      await request(
        "POST",
        `/tickets/${family.tickets[2].id}/cancel`,
        {},
        { booking: family.accessToken },
        204,
      );
      await request(
        "POST",
        "/bookings",
        { ...b, tickets: b.tickets.slice(0, 1) },
        undefined,
        409,
      );
    },
  );
  await t.test("concurrent quota and serial allocation", async () => {
    const b = body(2);
    const responses = await Promise.all(
      [1, 2].map(() =>
        fetch(base + "/bookings", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(b),
        }),
      ),
    );
    assert.deepEqual(responses.map((x) => x.status).sort(), [201, 409]);
    await Promise.all(responses.map((r) => r.text()));
  });
  await t.test("advance window, closed dates and capacity", async () => {
    await request("PATCH", `/salons/${salon.id}`, { advanceDays: 0 }, m);
    await request("POST", "/bookings", body(), undefined, 409);
    await request(
      "PATCH",
      `/salons/${salon.id}`,
      {
        advanceDays: 30,
        closedWeekdays: [new Date(tomorrow + "T00:00:00Z").getUTCDay()],
      },
      m,
    );
    await request("POST", "/bookings", body(), undefined, 409);
    await request(
      "PATCH",
      `/salons/${salon.id}`,
      { closedWeekdays: [], dailyCapacity: 1 },
      m,
    );
    await request("POST", "/bookings", body(2), undefined, 409);
    await request("PATCH", `/salons/${salon.id}`, { dailyCapacity: 40 }, m);
  });
  await t.test("manager-only transfer requires customer consent", async () => {
    const id = family.tickets[0].id,
      b = { toCutterId: cutter2.id, reason: "Balance queue" };
    await request("POST", `/tickets/${id}/transfer-proposals`, b, c, 403);
    const p = await request(
      "POST",
      `/tickets/${id}/transfer-proposals`,
      b,
      m,
      201,
    );
    await request("POST", `/transfers/${p.id}/execute`, {}, m, 409);
    await request(
      "POST",
      `/transfers/${p.id}/consent`,
      { accept: true },
      { booking: "bad" },
      403,
    );
    await request(
      "POST",
      `/transfers/${p.id}/consent`,
      { accept: true },
      { booking: family.accessToken },
      204,
    );
    const moved = await request("POST", `/transfers/${p.id}/execute`, {}, m);
    assert.equal(moved.cutterId, cutter2.id);
    await request("POST", `/transfers/${p.id}/execute`, {}, m, 409);
  });
  await t.test(
    "queue order, per-service completion and immutable performed services",
    async () => {
      live = await request(
        "POST",
        "/bookings",
        body(2, today()),
        undefined,
        201,
      );
      const [first, second] = live.tickets;
      await request("POST", `/tickets/${second.id}/start`, {}, c, 409);
      await request(
        "PATCH",
        `/tickets/${first.id}/services`,
        { serviceIds: [service.id, service2.id] },
        { booking: live.accessToken },
      );
      await request(
        "POST",
        `/tickets/${first.id}/check-in`,
        {},
        { booking: live.accessToken },
        204,
      );
      await request("POST", `/tickets/${first.id}/start`, {}, c2, 403);
      await request("POST", `/tickets/${first.id}/start`, {}, c, 204);
      await request(
        "POST",
        `/tickets/${first.id}/services/${service.id}/complete`,
        {},
        c,
        204,
      );
      await request(
        "PATCH",
        `/tickets/${first.id}/services`,
        { serviceIds: [service2.id] },
        m,
        409,
      );
      await request("POST", `/tickets/${first.id}/complete`, {}, c);
    },
  );
  await t.test(
    "payments, receipt, ratings and duplicate protection",
    async () => {
      const id = live.tickets[0].id;
      await request(
        "POST",
        `/finance/tickets/${id}/payment`,
        { method: "BKASH" },
        m,
        400,
      );
      const p = await request(
        "POST",
        `/finance/tickets/${id}/payment`,
        { method: "CASH" },
        m,
        201,
      );
      assert.equal(p.amount, "300");
      await request(
        "POST",
        `/finance/tickets/${id}/payment`,
        { method: "CASH" },
        m,
        409,
      );
      await request("GET", `/finance/tickets/${id}/invoice`, undefined, m);
      await request(
        "POST",
        `/tickets/${id}/review`,
        { rating: 6 },
        { booking: live.accessToken },
        400,
      );
      await request(
        "POST",
        `/tickets/${id}/review`,
        { rating: 5, comment: "Great service" },
        { booking: live.accessToken },
        201,
      );
      await request(
        "POST",
        `/tickets/${id}/review`,
        { rating: 4 },
        { booking: live.accessToken },
        409,
      );
      const reviews = await request("GET", `/cutters/${cutter.id}/reviews`);
      assert.equal(reviews.average, 5);
    },
  );
  await t.test(
    "no-show grace, check-in protection and notification outbox",
    async () => {
      const id = live.tickets[1].id;
      await request("POST", `/tickets/${id}/call`, {}, c, 204);
      await request("POST", `/tickets/${id}/call`, {}, c, 409);
      assert.equal(await processNoShows(), 0);
      await db.ticket.update({
        where: { id },
        data: { calledAt: new Date(Date.now() - 20 * 60000) },
      });
      assert.equal(await processNoShows(), 1);
      assert.equal(await processNoShows(), 0);
      assert.equal(
        (await db.ticket.findUnique({ where: { id } })).status,
        "NO_SHOW",
      );
      const b = await request(
          "POST",
          "/bookings",
          body(1, today()),
          undefined,
          201,
        ),
        next = b.tickets[0].id;
      await request("POST", `/tickets/${next}/call`, {}, c, 204);
      await request(
        "POST",
        `/tickets/${next}/check-in`,
        {},
        { booking: b.accessToken },
        204,
      );
      await db.ticket.update({
        where: { id: next },
        data: { calledAt: new Date(Date.now() - 20 * 60000) },
      });
      assert.equal(await processNoShows(), 0);
      await processNotifications();
      assert.ok(
        (await db.notification.count({ where: { status: "MOCKED" } })) > 0,
      );
      await request("GET", "/notifications", undefined, m, 403);
      const list = await request("GET", "/notifications", undefined, a);
      assert.ok(list.every((x) => !("message" in x) && !("to" in x)));
    },
  );
  await t.test("inventory prevents overdraft and records history", async () => {
    const p = await request(
      "POST",
      "/inventory",
      { name: "Shampoo", unit: "ml" },
      m,
      201,
    );
    await request(
      "POST",
      `/inventory/${p.id}/movements`,
      { delta: "500", reason: "Purchase" },
      m,
    );
    await request(
      "POST",
      `/inventory/${p.id}/movements`,
      { delta: "-501", reason: "Use" },
      m,
      409,
    );
    await request(
      "POST",
      `/inventory/${p.id}/movements`,
      { delta: "-50", reason: "Use" },
      o,
      403,
    );
    await request(
      "POST",
      `/inventory/${p.id}/movements`,
      { delta: "-50", reason: "Use" },
      m,
    );
    assert.equal(
      (await request("GET", `/inventory/${p.id}/movements`, undefined, m))
        .length,
      2,
    );
  });
  await t.test(
    "salary payout history, expenses and period financial reports",
    async () => {
      await request(
        "PATCH",
        `/finance/staff/${cutter.id}/salary`,
        { salary: "18000" },
        m,
        403,
      );
      await request(
        "PATCH",
        `/finance/staff/${cutter.id}/salary`,
        { salary: "18000" },
        a,
      );
      const path = `/finance/staff/${cutter.id}/payouts`;
      await request("POST", path, { period: today().slice(0, 7) }, m, 201);
      await request("POST", path, { period: today().slice(0, 7) }, m, 409);
      await request(
        "POST",
        "/finance/expenses",
        { amount: "500", category: "Electricity" },
        m,
        201,
      );
      const report = await request("GET", "/finance/reports", undefined, m);
      assert.equal(report.netCashFlow, "-18200");
      assert.equal((await request("GET", path, undefined, m)).length, 1);
      await request(
        "GET",
        "/finance/reports?from=2026-02-30",
        undefined,
        m,
        400,
      );
    },
  );
  await t.test(
    "dashboard snapshots and authenticated live stream",
    async () => {
      await request("GET", "/dashboard", undefined, undefined, 401);
      const snap = await request("GET", "/dashboard", undefined, m);
      assert.equal(snap.date, today());
      const abort = new AbortController();
      const r = await fetch(base + "/dashboard/stream", {
        headers: { authorization: `Bearer ${m.token}` },
        signal: abort.signal,
      });
      assert.equal(r.status, 200);
      assert.match(r.headers.get("content-type"), /text\/event-stream/);
      const reader = r.body.getReader();
      const { value } = await reader.read();
      assert.match(new TextDecoder().decode(value), /event: dashboard/);
      abort.abort();
    },
  );
  await t.test(
    "password reset rejects bad OTP, consumes good OTP and revokes sessions",
    async () => {
      await db.otp.create({
        data: {
          staffId: outsider.id,
          hash: otpHash(outsider.id, "123456"),
          expiresAt: new Date(Date.now() + 300000),
        },
      });
      await request(
        "POST",
        "/auth/reset-password",
        { phone: outsider.phone, code: "000000", password },
        undefined,
        400,
      );
      assert.equal(
        (await db.otp.findUnique({ where: { staffId: outsider.id } })).attempts,
        1,
      );
      await request("POST", "/auth/reset-password", {
        phone: outsider.phone,
        code: "123456",
        password: "Changed-password-42",
      });
      await request("GET", "/staff", undefined, o, 401);
    },
  );
});
