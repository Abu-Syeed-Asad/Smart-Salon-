import { randomInt } from "node:crypto";
import type { Actor } from "../../shared/core.js";
import {
  check,
  db,
  hash,
  otpHash,
  passwordHash,
  sms,
  token,
  tx,
  verifyPassword,
} from "../../shared/core.js";
import type * as validation from "./auth.schema.js";

export async function getProfile(a: Actor) {
  return await db.staff.findUniqueOrThrow({
    where: { id: a.id },
    select: {
      id: true,
      userId: true,
      name: true,
      phone: true,
      role: true,
      salonId: true,
      available: true,
    },
  });
}
export async function updateProfile(
  a: Actor,
  b: validation.UpdateProfileBodyInput,
) {
  const { password: current, ...data } = b;
  return await tx(async (t) => {
    const u = await t.staff.findUniqueOrThrow({ where: { id: a.id } });
    check(verifyPassword(current, u.passwordHash), "Invalid password", 401);
    if (b.phone && b.phone !== u.phone)
      await t.otp.deleteMany({ where: { staffId: u.id } });
    return t.staff.update({
      where: { id: u.id },
      data,
      select: {
        id: true,
        userId: true,
        name: true,
        phone: true,
        role: true,
        salonId: true,
      },
    });
  });
}
export async function login(b: validation.LoginBodyInput) {
  const u = await db.staff.findUnique({ where: { userId: b.userId } });
  check(
    u?.active && verifyPassword(b.password, u.passwordHash),
    "Invalid credentials",
    401,
  );
  const raw = token();
  await db.session.create({
    data: {
      tokenHash: hash(raw),
      staffId: u.id,
      expiresAt: new Date(Date.now() + 7 * 86400000),
    },
  });
  return { token: raw, role: u.role };
}
export async function logout(sessionToken: string) {
  await db.session.deleteMany({
    where: { tokenHash: hash(sessionToken) },
  });
}
export async function forgotPassword(b: validation.ForgotPasswordBodyInput) {
  const u = await db.staff.findUnique({ where: { phone: b.phone } });
  if (u?.active) {
    const code = String(randomInt(100000, 1000000));
    const issued = await tx(async (t) => {
      const old = await t.otp.findUnique({ where: { staffId: u.id } });
      if (old && Date.now() - old.createdAt.getTime() < 60000) return false;
      await t.otp.upsert({
        where: { staffId: u.id },
        create: {
          staffId: u.id,
          hash: otpHash(u.id, code),
          expiresAt: new Date(Date.now() + 300000),
        },
        update: {
          hash: otpHash(u.id, code),
          expiresAt: new Date(Date.now() + 300000),
          attempts: 0,
          createdAt: new Date(),
        },
      });
      return true;
    });
    if (issued) {
      try {
        await sms(
          u.phone,
          `Password reset code: ${code}. Expires in 5 minutes.`,
        );
      } catch {
        // Keep the same public response and resend cooldown for provider failures.
        console.error("Password reset SMS request failed");
      }
    }
  }
  return { message: "If eligible, a reset code will be sent." };
}
export async function resetPassword(b: validation.ResetPasswordBodyInput) {
  const ok = await tx(async (t) => {
    const u = await t.staff.findUnique({
      where: { phone: b.phone },
      include: { otp: true },
    });
    if (
      !u?.active ||
      !u.otp ||
      u.otp.expiresAt <= new Date() ||
      u.otp.attempts >= 3
    )
      return false;
    if (u.otp.hash !== otpHash(u.id, b.code)) {
      await t.otp.update({
        where: { staffId: u.id },
        data: { attempts: { increment: 1 } },
      });
      return false;
    }
    await t.staff.update({
      where: { id: u.id },
      data: { passwordHash: passwordHash(b.password) },
    });
    await t.otp.delete({ where: { staffId: u.id } });
    await t.session.deleteMany({ where: { staffId: u.id } });
    return true;
  });
  check(ok, "Invalid or expired code", 400);
  return { message: "Password reset" };
}
export async function changePassword(
  a: Actor,
  b: validation.ChangePasswordBodyInput,
) {
  await tx(async (t) => {
    const u = await t.staff.findUniqueOrThrow({ where: { id: a.id } });
    check(
      verifyPassword(b.oldPassword, u.passwordHash),
      "Invalid password",
      401,
    );
    await t.staff.update({
      where: { id: a.id },
      data: { passwordHash: passwordHash(b.password) },
    });
    await t.session.deleteMany({ where: { staffId: a.id } });
  });
}
