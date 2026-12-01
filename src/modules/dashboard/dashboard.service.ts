import type { Actor } from "../../shared/core.js";
import { db, today } from "../../shared/core.js";
export async function snapshot(a: Actor, salonId: string) {
  const where = {
    date: today(),
    cutter: a.role === "CUTTER" ? { id: a.id } : { salonId },
  };
  const [counts, queue] = await Promise.all([
    db.ticket.groupBy({ by: ["status"], where, _count: true }),
    db.ticket.findMany({
      where: { ...where, status: { in: ["BOOKED", "WAITING", "SERVING"] } },
      select: {
        id: true,
        cutterId: true,
        serial: true,
        status: true,
        personName: true,
        minutes: true,
        calledAt: true,
        checkedInAt: true,
      },
      orderBy: [{ cutterId: "asc" }, { serial: "asc" }],
    }),
  ]);
  return { date: today(), updatedAt: new Date(), counts, queue };
}
