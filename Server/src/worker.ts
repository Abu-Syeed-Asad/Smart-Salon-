import type { Prisma } from "@prisma/client";
import { db, env, today, tx } from "./shared/core.js";
import { enqueue, sendSms } from "./shared/notifications.js";

export async function processNoShows(now = new Date()) {
  const cutoff = new Date(+now - env.NO_SHOW_GRACE_MINUTES * 60000);
  const where: Prisma.TicketWhereInput = {
    OR: [
      { status: { in: ["BOOKED", "WAITING"] }, date: { lt: today() } },
      {
        status: "WAITING",
        calledAt: { lte: cutoff },
        checkedInAt: null,
        date: today(),
      },
    ],
  };
  const overdue = await db.ticket.findMany({
    where,
    select: { id: true },
    take: 100,
    orderBy: { date: "asc" },
  });
  let changed = 0;
  for (const candidate of overdue) {
    changed += await tx(async (t) => {
      const x = await t.ticket.findFirst({
        where: { ...where, id: candidate.id },
        include: { booking: { include: { customer: true } } },
      });
      if (!x) return 0;
      await t.ticket.update({
        where: { id: x.id },
        data: { status: "NO_SHOW" },
      });
      await t.audit.create({
        data: { actor: "system", action: "NO_SHOW", target: x.id },
      });
      await enqueue(
        t,
        `no-show:${x.id}`,
        x.booking.customer.phone,
        `Ticket ${x.serial} on ${x.date} was marked no-show. Please contact the salon.`,
      );
      return 1;
    });
  }
  return changed;
}

export async function processNotifications(now = new Date()) {
  const candidates = await db.notification.findMany({
    where: {
      OR: [
        { status: "PENDING", nextAttemptAt: { lte: now } },
        { status: "PROCESSING", lockedUntil: { lte: now } },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: 20,
  });
  for (const n of candidates) {
    const lockUntil = new Date(Date.now() + 60000);
    const claimed = await db.notification.updateMany({
      where: {
        id: n.id,
        OR: [
          { status: "PENDING", nextAttemptAt: { lte: now } },
          { status: "PROCESSING", lockedUntil: { lte: now } },
        ],
      },
      data: {
        status: "PROCESSING",
        lockedUntil: lockUntil,
        attempts: { increment: 1 },
      },
    });
    if (!claimed.count) continue;
    try {
      const providerId = await sendSms(n.to, n.message, n.id);
      await db.notification.updateMany({
        where: { id: n.id, status: "PROCESSING", lockedUntil: lockUntil },
        data: {
          status: env.SMS_MODE === "mock" ? "MOCKED" : "SENT",
          providerId,
          sentAt: new Date(),
          lockedUntil: null,
          lastError: null,
        },
      });
    } catch {
      const attempts = n.attempts + 1;
      await db.notification.updateMany({
        where: { id: n.id, status: "PROCESSING", lockedUntil: lockUntil },
        data: {
          status: attempts >= env.SMS_MAX_ATTEMPTS ? "FAILED" : "PENDING",
          lastError: "Provider request failed",
          lockedUntil: null,
          nextAttemptAt: new Date(
            Date.now() + Math.min(3600000, 2 ** attempts * 30000),
          ),
        },
      });
    }
  }
  return candidates.length;
}

export function startWorker() {
  let running: Promise<void> | undefined;
  const tick = () => {
    if (!running)
      running = (async () => {
        await processNoShows();
        await processNotifications();
      })()
        .catch((e) =>
          console.error(
            "Worker failed",
            e instanceof Error ? e.name : "unknown",
          ),
        )
        .finally(() => {
          running = undefined;
        });
  };
  const timer = setInterval(tick, env.WORKER_INTERVAL_MS);
  timer.unref();
  tick();
  return async () => {
    clearInterval(timer);
    await running;
  };
}
