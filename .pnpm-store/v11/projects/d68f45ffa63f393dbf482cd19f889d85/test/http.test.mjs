import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { catchAsync } from "../dist/utils/catchAsync.js";
import { sendResponse } from "../dist/utils/sendResponse.js";
import { HttpError } from "../dist/errors/HttpError.js";
import {
  errorHandler,
  normalizeError,
} from "../dist/middlewares/errorHandler.js";
import {
  validateRequest,
  getValidated,
} from "../dist/middlewares/validateRequest.js";
import { notFound } from "../dist/middlewares/notFound.js";
import {
  createBookingBodySchema,
  getCutterQueueQuerySchema,
} from "../dist/modules/booking/booking.schema.js";
import { updateServiceBodySchema } from "../dist/modules/catalog/catalog.schema.js";
import {
  getReportQuerySchema,
  createPayoutBodySchema,
  recordPaymentBodySchema,
} from "../dist/modules/finance/finance.schema.js";
import { calendarDateSchema } from "../dist/schemas/common.schema.js";

test("HTTP errors, validation middleware and response contract", async (t) => {
  const app = express();
  app.use(express.json({ limit: "1kb" }));
  let refinements = 0;
  const body = z
    .object({
      name: z
        .string()
        .trim()
        .min(1)
        .refine(async () => {
          refinements++;
          return true;
        }),
    })
    .strict();
  const params = z.object({ id: z.string().uuid() });
  const query = z.object({ page: z.coerce.number().int().min(1).default(1) });
  app.post(
    "/validate/:id",
    validateRequest({ body, params, query }),
    catchAsync((req, res) => {
      sendResponse(res, {
        statusCode: 201,
        message: "Created",
        data: {
          ...getValidated(res, body, "body"),
          ...getValidated(res, query, "query"),
          rawQuery: req.query.page,
        },
      });
    }),
  );
  app.get(
    "/async",
    catchAsync(async () => {
      throw new Error("SQL secret password=do-not-expose");
    }),
  );
  app.get(
    "/sync",
    catchAsync(() => {
      throw new HttpError(403, "Not allowed");
    }),
  );
  app.get(
    "/empty-rejection",
    catchAsync(async () => Promise.reject()),
  );
  app.get(
    "/missing-validation",
    catchAsync((_req, res) => {
      getValidated(res, body, "body");
    }),
  );
  app.post(
    "/empty",
    catchAsync((_req, res) =>
      sendResponse(res, {
        statusCode: 204,
        message: "Deleted",
        data: { ignored: true },
      }),
    ),
  );
  app.get(
    "/false",
    catchAsync((_req, res) =>
      sendResponse(res, { statusCode: 200, message: "OK", data: false }),
    ),
  );
  app.get(
    "/limited",
    rateLimit({
      windowMs: 60000,
      limit: 1,
      handler: (_req, _res, next) =>
        next(new HttpError(429, "Too many requests")),
    }),
    catchAsync((_req, res) =>
      sendResponse(res, { statusCode: 200, message: "OK", data: null }),
    ),
  );
  app.use(notFound);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, value, headers = {}) =>
    fetch(base + path, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: value,
    });
  const id = "00000000-0000-4000-8000-000000000001";

  await t.test(
    "validates once, applies transformations and respects Express query getter",
    async () => {
      const r = await post(
        `/validate/${id}?page=2`,
        JSON.stringify({ name: " Alice " }),
      );
      assert.equal(r.status, 201);
      assert.deepEqual(await r.json(), {
        success: true,
        statusCode: 201,
        message: "Created",
        data: { name: "Alice", page: 2, rawQuery: "2" },
      });
      assert.equal(refinements, 1);
    },
  );
  await t.test(
    "collects body, parameter and query issues with source paths",
    async () => {
      const r = await post(
        "/validate/not-uuid?page=bad",
        JSON.stringify({ name: "", extra: true }),
      );
      const error = await r.json();
      assert.equal(r.status, 400);
      assert.equal(error.code, "VALIDATION_ERROR");
      assert.equal(error.success, false);
      for (const path of ["params.id", "query.page", "body.name", "body"])
        assert.ok(
          error.errorSources.some((e) => e.path === path),
          path,
        );
      assert.ok(!("stack" in error));
    },
  );
  await t.test(
    "rejects malformed JSON and oversized request bodies",
    async () => {
      let r = await post(`/validate/${id}`, '{"name":');
      assert.equal(r.status, 400);
      assert.equal((await r.json()).code, "INVALID_JSON");
      r = await post(
        `/validate/${id}`,
        JSON.stringify({ name: "x".repeat(2000) }),
      );
      assert.equal(r.status, 413);
      assert.equal((await r.json()).code, "PAYLOAD_TOO_LARGE");
      r = await post(`/validate/${id}`, "{}", {
        "content-encoding": "not-supported",
      });
      assert.equal(r.status, 415);
      assert.equal((await r.json()).code, "UNSUPPORTED_MEDIA_TYPE");
    },
  );
  await t.test(
    "forwards synchronous, asynchronous and empty promise rejections",
    async () => {
      for (const path of [
        "/async",
        "/empty-rejection",
        "/missing-validation",
      ]) {
        const r = await fetch(base + path);
        assert.equal(r.status, 500);
        const value = await r.json();
        assert.equal(value.code, "INTERNAL_ERROR");
        assert.equal(value.message, "Internal server error");
        assert.doesNotMatch(JSON.stringify(value), /SQL|password|stack|secret/);
      }
      const r = await fetch(base + "/sync");
      assert.equal(r.status, 403);
      assert.equal((await r.json()).message, "Not allowed");
    },
  );
  await t.test("keeps 204 bodyless and preserves false data", async () => {
    let r = await post("/empty", "{}");
    assert.equal(r.status, 204);
    assert.equal(await r.text(), "");
    r = await fetch(base + "/false");
    assert.equal((await r.json()).data, false);
  });
  await t.test(
    "uses the error envelope for missing routes and throttling",
    async () => {
      let r = await fetch(base + "/unknown");
      assert.equal(r.status, 404);
      assert.equal((await r.json()).code, "NOT_FOUND");
      await fetch(base + "/limited");
      r = await fetch(base + "/limited");
      assert.equal(r.status, 429);
      assert.equal((await r.json()).code, "RATE_LIMITED");
    },
  );
});

test("Prisma errors map to safe and appropriate HTTP statuses", () => {
  for (const [code, status] of [
    ["P2000", 400],
    ["P2002", 409],
    ["P2003", 409],
    ["P2004", 409],
    ["P2014", 409],
    ["P2025", 404],
    ["P2034", 409],
    ["P2024", 503],
    ["P2028", 503],
    ["P1001", 503],
    ["P9999", 500],
  ]) {
    const e = new Prisma.PrismaClientKnownRequestError(
      "Sensitive SQL or credentials",
      { code, clientVersion: "6.19.0", meta: { target: ["secret"] } },
    );
    const result = normalizeError(e);
    assert.equal(result.statusCode, status, code);
    assert.doesNotMatch(
      JSON.stringify(result),
      /Sensitive|SQL|credentials|secret/,
    );
  }
  assert.equal(
    normalizeError(
      new Prisma.PrismaClientValidationError("Internal query details", {
        clientVersion: "6.19.0",
      }),
    ).statusCode,
    500,
  );
  assert.equal(
    normalizeError(
      new Prisma.PrismaClientInitializationError("connection secret", "6.19.0"),
    ).statusCode,
    503,
  );
  assert.equal(
    normalizeError(new HttpError(500, "secret")).message,
    "Internal server error",
  );
});

test("already-started responses delegate to Express without a second JSON response", () => {
  const error = new Error("stream failure");
  let forwarded;
  errorHandler(
    error,
    {},
    { headersSent: true, json: () => assert.fail("must not send JSON") },
    (e) => {
      forwarded = e;
    },
  );
  assert.equal(forwarded, error);
});

test("module schemas enforce dates, strict bodies and nonempty patches", () => {
  assert.equal(calendarDateSchema.safeParse("2026-02-30").success, false);
  assert.equal(calendarDateSchema.safeParse("2028-02-29").success, true);
  assert.equal(
    getCutterQueueQuerySchema.safeParse({ date: "not-a-date" }).success,
    false,
  );
  assert.equal(
    getReportQuerySchema.safeParse({ from: "2026-12-02", to: "2026-12-01" })
      .success,
    false,
  );
  assert.equal(updateServiceBodySchema.safeParse({}).success, false);
  assert.equal(
    updateServiceBodySchema.safeParse({ unknown: true }).success,
    false,
  );
  assert.equal(
    createPayoutBodySchema.safeParse({ period: "2026-11", amount: "not-money" })
      .success,
    false,
  );
  const payment = recordPaymentBodySchema.safeParse({ method: "BKASH" });
  assert.equal(payment.success, false);
  assert.equal(payment.error.issues[0].path[0], "reference");
  const request = {
    name: "Customer",
    phone: "01700000000",
    date: "2099-12-01",
    cutterId: "00000000-0000-4000-8000-000000000001",
    tickets: [
      {
        personName: "Customer",
        serviceIds: ["00000000-0000-4000-8000-000000000002"],
      },
    ],
  };
  assert.equal(createBookingBodySchema.parse(request).phone, "+8801700000000");
  assert.equal(
    createBookingBodySchema.safeParse({ ...request, admin: true }).success,
    false,
  );
});
