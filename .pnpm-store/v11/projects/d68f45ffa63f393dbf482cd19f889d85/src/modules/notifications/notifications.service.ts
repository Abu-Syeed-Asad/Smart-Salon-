import { check, db } from "../../shared/core.js";

export async function listNotifications() {
  return await db.notification.findMany({
    select: {
      id: true,
      status: true,
      attempts: true,
      providerId: true,
      lastError: true,
      createdAt: true,
      sentAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
export async function retryNotification(id: string) {
  const r = await db.notification.updateMany({
    where: { id: id, status: "FAILED" },
    data: {
      status: "PENDING",
      attempts: 0,
      nextAttemptAt: new Date(),
      lastError: null,
    },
  });
  check(r.count, "Only failed notifications can be retried", 409);
}
