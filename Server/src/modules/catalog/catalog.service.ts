import type { Actor } from "../../shared/core.js";
import { check, db, scope, tx } from "../../shared/core.js";
import type * as validation from "./catalog.schema.js";

export async function listSalons() {
  return await db.salon.findMany();
}
export async function createSalon(input: validation.CreateSalonBodyInput) {
  return await db.salon.create({
    data: input,
  });
}
export async function listCutters(id: string) {
  return await db.staff.findMany({
    where: { salonId: id, role: "CUTTER", active: true },
    select: { id: true, name: true, available: true },
  });
}
export async function listServices(id: string) {
  return await db.service.findMany({
    where: { salonId: id, active: true },
  });
}
export async function createService(
  a: Actor,
  input: validation.CreateServiceBodyInput,
  id: string,
) {
  scope(a, id);
  return await db.service.create({
    data: { salonId: id, ...input },
  });
}
export async function updateService(
  a: Actor,
  input: validation.UpdateServiceBodyInput,
  id: string,
) {
  const s = await db.service.findUniqueOrThrow({
    where: { id: id },
  });
  scope(a, s.salonId);
  return await db.service.update({
    where: { id: s.id },
    data: input,
  });
}
export async function updateSalon(
  a: Actor,
  b: validation.UpdateSalonBodyInput,
  id: string,
) {
  scope(a, id);
  return await tx(async (t) => {
    const old = await t.salon.findUniqueOrThrow({
      where: { id: id },
    });
    check(
      (b.openingTime ?? old.openingTime) < (b.closingTime ?? old.closingTime),
      "Closing time must follow opening time",
    );
    return t.salon.update({ where: { id: old.id }, data: b });
  });
}
export async function archiveService(a: Actor, id: string) {
  const s = await db.service.findUniqueOrThrow({
    where: { id: id },
  });
  scope(a, s.salonId);
  await db.service.update({ where: { id: s.id }, data: { active: false } });
}
