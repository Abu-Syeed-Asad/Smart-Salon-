import test from "node:test";
import assert from "node:assert/strict";
import { app } from "../dist/app.js";
import { db, passwordHash, otpHash } from "../dist/shared/core.js";
import { env } from "../dist/shared/config.js";

test("password recovery provider failure and OTP lockout", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
  const realFetch = globalThis.fetch,
    saved = { ...env };
  t.after(async () => {
    globalThis.fetch = realFetch;
    Object.assign(env, saved);
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    await db.$disconnect();
  });
  const user = await db.staff.create({
    data: {
      userId: "recovery-admin",
      name: "Recovery",
      phone: "+8801800000001",
      passwordHash: passwordHash("Recovery-password-42"),
      role: "ADMIN",
    },
  });
  const post = async (path, body) =>
    realFetch(base + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  let sends = 0;
  env.SMS_MODE = "twilio";
  env.TWILIO_ACCOUNT_SID = "ACtest";
  env.TWILIO_AUTH_TOKEN = "test";
  env.TWILIO_FROM = "+15005550006";
  globalThis.fetch = async () => {
    sends++;
    return new Response("{}", { status: 503 });
  };
  const known = await post("/forgot-password", { phone: user.phone });
  const unknown = await post("/forgot-password", { phone: "+8801800000002" });
  assert.equal(known.status, 200);
  assert.equal(unknown.status, 200);
  assert.deepEqual(await known.json(), await unknown.json());
  assert.equal(sends, 1);
  assert.equal(
    (await post("/forgot-password", { phone: user.phone })).status,
    200,
  );
  assert.equal(sends, 1);
  await db.otp.update({
    where: { staffId: user.id },
    data: { hash: otpHash(user.id, "123456") },
  });
  for (let i = 0; i < 3; i++)
    assert.equal(
      (
        await post("/reset-password", {
          phone: user.phone,
          code: "000000",
          password: "Changed-password-42",
        })
      ).status,
      400,
    );
  assert.equal(
    (
      await post("/reset-password", {
        phone: user.phone,
        code: "123456",
        password: "Changed-password-42",
      })
    ).status,
    400,
  );
  assert.equal(
    (await db.otp.findUnique({ where: { staffId: user.id } })).attempts,
    3,
  );
});
