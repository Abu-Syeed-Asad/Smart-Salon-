import { Prisma } from "@prisma/client";
import { check, today } from "./core.js";

export const businessTime = (date: string, time: string) =>
  new Date(`${date}T${time}:00+06:00`);
export async function capacity(
  t: Prisma.TransactionClient,
  cutterId: string,
  date: string,
  minutes: number,
  count: number,
  excludeId?: string,
) {
  const c = await t.staff.findUniqueOrThrow({
    where: { id: cutterId },
    include: { salon: true },
  });
  check(
    c.role === "CUTTER" && c.active && c.available && c.salon,
    "Cutter unavailable",
    409,
  );
  const s = c.salon;
  const days =
    (+new Date(date + "T00:00:00Z") - +new Date(today() + "T00:00:00Z")) /
    86400000;
  check(
    days >= 0 && days <= s.advanceDays,
    "Outside advance booking window",
    409,
  );
  check(
    !s.closedWeekdays.includes(new Date(date + "T00:00:00Z").getUTCDay()),
    "Salon closed on this day",
    409,
  );
  const end = businessTime(date, s.closingTime);
  const start = Math.max(+businessTime(date, s.openingTime), Date.now());
  const existing = await t.ticket.findMany({
    where: {
      cutterId,
      date,
      id: excludeId ? { not: excludeId } : undefined,
      status: { in: ["BOOKED", "WAITING", "SERVING"] },
    },
    select: { minutes: true, status: true, startedAt: true },
  });
  const dailyTickets = await t.ticket.count({
    where: { cutterId, date, id: excludeId ? { not: excludeId } : undefined },
  });
  const load = existing.reduce(
    (n, x) =>
      n +
      (x.status === "SERVING" && x.startedAt
        ? Math.max(0, x.minutes - (Date.now() - +x.startedAt) / 60000)
        : x.minutes),
    0,
  );
  check(
    dailyTickets + count <= s.dailyCapacity &&
      load + minutes <= (+end - start) / 60000,
    "Cutter capacity exceeded",
    409,
  );
}
