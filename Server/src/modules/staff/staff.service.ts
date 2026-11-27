import type { Actor } from "../../shared/core.js";
import { check, db, passwordHash, scope, tx } from "../../shared/core.js";
import type * as validation from "./staff.schema.js";
const publicSelect = {
  id: true,
  userId: true,
  name: true,
  phone: true,
  role: true,
  active: true,
  salonId: true,
  salary: true,
  available: true,
} as const;
export async function createStaff(
  a: Actor,
  b: validation.CreateStaffBodyInput,
) {
  scope(a, b.salonId);
  check(a.role === "ADMIN" || b.role === "CUTTER", "Forbidden", 403);
  const { password: p, ...data } = b;
  return await db.staff.create({
    data: { ...data, passwordHash: passwordHash(p) },
    select: publicSelect,
  });
}
export async function listStaff(a: Actor) {
  return await db.staff.findMany({
    where: a.role === "ADMIN" ? {} : { salonId: a.salonId, role: "CUTTER" },
    select: publicSelect,
  });
}
export async function updateStaff(
  a: Actor,
  b: validation.UpdateStaffBodyInput,
  id: string,
) {
  return await tx(async (t) => {
    const u = await t.staff.findUniqueOrThrow({
      where: { id: id },
    });
    scope(a, u.salonId);
    check(
      (a.role === "ADMIN" && u.role !== "ADMIN") ||
        (a.role === "MANAGER" && u.role === "CUTTER"),
      "Forbidden",
      403,
    );
    if (b.active === false) {
      check(
        (await t.ticket.count({
          where: {
            cutterId: u.id,
            status: { in: ["BOOKED", "WAITING", "SERVING"] },
          },
        })) === 0,
        "Resolve active tickets first",
        409,
      );
      await t.session.deleteMany({ where: { staffId: u.id } });
    }
    await t.audit.create({
      data: { actor: a.id, action: "STAFF_UPDATED", target: u.id },
    });
    return t.staff.update({
      where: { id: u.id },
      data: b,
      select: publicSelect,
    });
  });
}
export async function deactivateStaff(a: Actor, id: string) {
  await tx(async (t) => {
    const u = await t.staff.findUniqueOrThrow({ where: { id: id } });
    scope(a, u.salonId);
    check(
      u.role !== "ADMIN" && (a.role === "ADMIN" || u.role === "CUTTER"),
      "Forbidden",
      403,
    );
    check(
      (await t.ticket.count({
        where: {
          cutterId: u.id,
          status: { in: ["BOOKED", "WAITING", "SERVING"] },
        },
      })) === 0,
      "Resolve active tickets first",
      409,
    );
    await t.staff.update({ where: { id: u.id }, data: { active: false } });
    await t.session.deleteMany({ where: { staffId: u.id } });
    await t.audit.create({
      data: { actor: a.id, action: "DEACTIVATE", target: u.id },
    });
  });
}
