import { Prisma, PrismaClient } from "@prisma/client";
import "dotenv/config";
import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { HttpError } from "../errors/HttpError.js";
export { HttpError } from "../errors/HttpError.js";
export { dateInput, password, phone } from "../schemas/common.schema.js";
export { env } from "./config.js";
export { today } from "./date.js";
export { sendSms as sms } from "./notifications.js";

import type { Request } from "express";
import { env } from "./config.js";
export const db = new PrismaClient();

export function check(
  value: unknown,
  message: string,
  status = 400,
): asserts value {
  if (!value) throw new HttpError(status, message);
}

export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const token = () => randomBytes(32).toString("hex");
export const otpHash = (id: string, code: string) =>
  createHmac("sha256", env.OTP_SECRET)
    .update(id + ":" + code)
    .digest("hex");
export function passwordHash(p: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(p, salt, 64).toString("hex");
}
export function verifyPassword(p: string, h: string) {
  const [salt, key] = h.split(":");
  return (
    !!salt &&
    !!key &&
    /^[a-f0-9]{128}$/.test(key) &&
    timingSafeEqual(Buffer.from(key, "hex"), scryptSync(p, salt, 64))
  );
}

export async function tx<T>(
  fn: (t: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await db.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10000,
        timeout: 20000,
      });
    } catch (e) {
      if (
        i >= 3 ||
        !(e instanceof Prisma.PrismaClientKnownRequestError) ||
        !(
          e.code === "P2034" ||
          (e.code === "P2002" &&
            ["Customer", "Quota", "Counter"].includes(
              String(e.meta?.modelName),
            ))
        )
      )
        throw e;
      await new Promise((r) => setTimeout(r, 25 * (i + 1)));
    }
  }
}
export type Actor = {
  id: string;
  role: "ADMIN" | "MANAGER" | "CUTTER";
  salonId: string | null;
};
export async function actor(
  req: Request,
  ...roles: Actor["role"][]
): Promise<Actor> {
  const raw = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
  check(raw, "Authentication required", 401);
  const s = await db.session.findUnique({
    where: { tokenHash: hash(raw) },
    include: { staff: true },
  });
  check(
    s && s.expiresAt > new Date() && s.staff.active,
    "Invalid session",
    401,
  );
  check(roles.includes(s.staff.role), "Forbidden", 403);
  return s.staff;
}
export function scope(a: Actor, salonId: string | null) {
  check(
    a.role === "ADMIN" || (!!a.salonId && a.salonId === salonId),
    "Outside assigned salon",
    403,
  );
}
export const hashBookingToken = (v: string | undefined) => {
  check(v, "Booking token required", 401);
  return hash(v);
};
