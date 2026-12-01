import { Prisma } from "@prisma/client";
import type { Actor } from "../../shared/core.js";
import { check, db, scope, tx } from "../../shared/core.js";
import type * as validation from "./inventory.schema.js";

export async function updateProduct(
  a: Actor,
  b: validation.UpdateProductBodyInput,
  id: string,
) {
  const p = await db.product.findUniqueOrThrow({
    where: { id: id },
  });
  scope(a, p.salonId);
  return await db.product.update({ where: { id: p.id }, data: b });
}
export async function listMovements(
  a: Actor,
  page: validation.ListMovementsPageInput,
  id: string,
) {
  const p = await db.product.findUniqueOrThrow({
    where: { id: id },
  });
  scope(a, p.salonId);
  return await db.stockMovement.findMany({
    where: { productId: p.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    skip: (page - 1) * 50,
  });
}
export async function listProducts(a: Actor) {
  const items = await db.product.findMany({
    where: { salonId: a.salonId ?? "" },
  });
  return items.map((p) => ({
    ...p,
    lowStock: p.quantity.lte(p.lowStockThreshold),
  }));
}
export async function createProduct(
  a: Actor,
  b: validation.CreateProductBodyInput,
) {
  check(a.salonId, "No salon", 403);
  return await db.product.create({ data: { ...b, salonId: a.salonId } });
}
export async function recordMovement(
  a: Actor,
  b: validation.RecordMovementBodyInput,
  id: string,
) {
  const result = await tx(async (t) => {
    const p = await t.product.findUniqueOrThrow({
      where: { id: id },
    });
    scope(a, p.salonId);
    check(p.active, "Product is archived", 409);
    const delta = new Prisma.Decimal(b.delta);
    check(
      !delta.isZero() && p.quantity.plus(delta).gte(0),
      "Invalid stock movement",
      409,
    );
    await t.stockMovement.create({
      data: { productId: p.id, delta, reason: b.reason, recordedBy: a.id },
    });
    return t.product.update({
      where: { id: p.id },
      data: { quantity: { increment: delta } },
    });
  });
  return result;
}
