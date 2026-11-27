import { Prisma } from "@prisma/client";
import { env } from "./config.js";

export async function enqueue(
  t: Prisma.TransactionClient,
  dedupeKey: string,
  to: string,
  message: string,
) {
  await t.notification.upsert({
    where: { dedupeKey },
    update: {},
    create: { dedupeKey, to, message },
  });
}

// Provider acceptance is not a handset delivery receipt. Never log SMS contents.
export async function sendSms(
  to: string,
  message: string,
  idempotencyKey?: string,
): Promise<string | undefined> {
  if (env.SMS_MODE === "mock") return;
  let url = env.SMS_API_URL;
  let headers: Record<string, string> = {
    "content-type": "application/json",
    authorization: `Bearer ${env.SMS_API_KEY}`,
  };
  let body = JSON.stringify({ to, message });
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  if (env.SMS_MODE === "twilio") {
    url = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;
    headers = {
      "content-type": "application/x-www-form-urlencoded",
      authorization: `Basic ${Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64")}`,
    };
    body = new URLSearchParams({
      To: to,
      From: env.TWILIO_FROM,
      Body: message,
    }).toString();
  }
  const r = await fetch(url, {
    method: "POST",
    headers,
    body,
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error(`SMS provider HTTP ${r.status}`);
  const result = (await r.json().catch(() => ({}))) as {
    sid?: string;
    id?: string;
  };
  return result.sid ?? result.id;
}
