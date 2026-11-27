import { Prisma } from "@prisma/client";
import type { Actor } from "../../shared/core.js";
import {
  check,
  db,
  hash,
  hashBookingToken,
  scope,
  today,
  token,
  tx,
} from "../../shared/core.js";
import { enqueue } from "../../shared/notifications.js";
import { businessTime, capacity } from "../../shared/scheduling.js";
import type * as validation from "./booking.schema.js";
async function nextSerial(
  t: Prisma.TransactionClient,
  cutterId: string,
  date: string,
) {
  return (
    await t.counter.upsert({
      where: { cutterId_date: { cutterId, date } },
      create: { cutterId, date, last: 1 },
      update: { last: { increment: 1 } },
    })
  ).last;
}
async function lines(
  t: Prisma.TransactionClient,
  salonId: string,
  serviceIds: string[],
  old: {
    serviceId: string;
    name: string;
    price: Prisma.Decimal;
    minutes: number;
  }[] = [],
) {
  const ss = await t.service.findMany({
    where: { id: { in: serviceIds }, salonId },
  });
  check(
    ss.length === serviceIds.length &&
      ss.every((s) => s.active || old.some((l) => l.serviceId === s.id)),
    "Invalid service selection",
  );
  return ss.map(
    (s) =>
      old.find((x) => x.serviceId === s.id) ?? {
        serviceId: s.id,
        name: s.name,
        price: s.price,
        minutes: s.minutes,
      },
  );
}
function totals(ls: { price: Prisma.Decimal; minutes: number }[]) {
  return {
    minutes: ls.reduce((a, l) => a + l.minutes, 0),
    total: ls.reduce((a, l) => a.plus(l.price), new Prisma.Decimal(0)),
  };
}
async function queue(cutterId: string, date: string) {
  const tickets = await db.ticket.findMany({
    where: { cutterId, date, status: { in: ["BOOKED", "WAITING", "SERVING"] } },
    orderBy: { serial: "asc" },
    select: {
      id: true,
      serial: true,
      minutes: true,
      status: true,
      startedAt: true,
    },
  });
  const active = tickets.find((t) => t.status === "SERVING");
  let wait = active
    ? Math.max(
        0,
        active.minutes -
          Math.floor((Date.now() - active.startedAt!.getTime()) / 60000),
      )
    : 0;
  const estimates = tickets
    .filter((t) => t.status !== "SERVING")
    .map((t) => {
      const eta = wait;
      wait += t.minutes;
      return { id: t.id, serial: t.serial, eta };
    });
  return {
    currentSerial: active?.serial ?? null,
    waiting: estimates.length,
    estimatedWait: wait,
    estimates,
  };
}
async function create(
  b: validation.CreateBookingBodyInput,
  manager?: {
    id: string;
    salonId: string | null;
    role: "MANAGER" | "ADMIN" | "CUTTER";
  },
) {
  const raw = token();
  const result = await tx(async (t) => {
    const c = await t.staff.findUniqueOrThrow({ where: { id: b.cutterId } });
    check(
      c.role === "CUTTER" && c.active && c.available && c.salonId,
      "Cutter unavailable",
      409,
    );
    if (manager) scope(manager, c.salonId);
    const selected = await Promise.all(
      b.tickets.map((item) => lines(t, c.salonId!, item.serviceIds)),
    );
    await capacity(
      t,
      c.id,
      b.date,
      selected.flat().reduce((n, l) => n + l.minutes, 0),
      b.tickets.length,
    );
    const customer = await t.customer.upsert({
      where: { phone: b.phone },
      create: { name: b.name, phone: b.phone },
      update: {},
    });
    await t.quota.upsert({
      where: { customerId_date: { customerId: customer.id, date: b.date } },
      create: { customerId: customer.id, date: b.date },
      update: {},
    });
    const changed = await t.quota.updateMany({
      where: {
        customerId: customer.id,
        date: b.date,
        used: { lte: 3 - b.tickets.length },
      },
      data: { used: { increment: b.tickets.length } },
    });
    check(changed.count === 1, "Daily ticket quota exceeded", 409);
    const session = await t.booking.create({
      data: { customerId: customer.id, date: b.date, tokenHash: hash(raw) },
    });
    for (const [index, item] of b.tickets.entries()) {
      const ls = selected[index];
      await t.ticket.create({
        data: {
          bookingId: session.id,
          cutterId: c.id,
          date: b.date,
          serial: await nextSerial(t, c.id, b.date),
          personName: item.personName,
          ...totals(ls),
          lines: { create: ls },
        },
      });
    }
    await enqueue(
      t,
      `booking:${session.id}`,
      customer.phone,
      `Booking confirmed for ${b.date}: ${b.tickets.length} ticket(s). Keep your booking access token private.`,
    );
    return t.booking.findUniqueOrThrow({
      where: { id: session.id },
      select: { id: true, date: true, tickets: { include: { lines: true } } },
    });
  });
  return { ...result, accessToken: raw };
}
async function authorizedTicket(
  t: Prisma.TransactionClient,
  id: string,
  accessToken: string | undefined,
  a?: {
    id: string;
    salonId: string | null;
    role: "MANAGER" | "ADMIN" | "CUTTER";
  },
) {
  const ticket = await t.ticket.findUniqueOrThrow({
    where: { id: id },
    include: { booking: true, cutter: true, lines: true },
  });
  if (a) scope(a, ticket.cutter.salonId);
  else
    check(
      ticket.booking.tokenHash === hashBookingToken(accessToken),
      "Forbidden",
      403,
    );
  return ticket;
}
export async function checkIn(
  a: Actor | undefined,
  accessToken: string | undefined,
  id: string,
) {
  await tx(async (t) => {
    const x = await authorizedTicket(t, id, accessToken, a);
    check(
      x.date === today() && ["BOOKED", "WAITING"].includes(x.status),
      "Cannot check in",
      409,
    );
    await t.ticket.update({
      where: { id: x.id },
      data: { checkedInAt: new Date() },
    });
  });
}
export async function callTicket(
  a: Actor,
  accessToken: string | undefined,
  id: string,
) {
  await tx(async (t) => {
    const x = await authorizedTicket(t, id, accessToken, a);
    check(a.role === "MANAGER" || x.cutterId === a.id, "Forbidden", 403);
    check(
      x.date === today() && ["BOOKED", "WAITING"].includes(x.status),
      "Cannot call ticket",
      409,
    );
    check(!x.calledAt, "Ticket already called", 409);
    const salon = await t.salon.findUniqueOrThrow({
      where: { id: x.cutter.salonId! },
    });
    check(
      new Date() >= businessTime(x.date, salon.openingTime) &&
        new Date() < businessTime(x.date, salon.closingTime),
      "Outside working hours",
      409,
    );
    check(
      (await t.ticket.count({
        where: {
          cutterId: x.cutterId,
          date: x.date,
          OR: [
            { status: "SERVING" },
            { serial: { lt: x.serial }, status: { in: ["BOOKED", "WAITING"] } },
          ],
        },
      })) === 0,
      "Call only the next ticket after service finishes",
      409,
    );
    await t.ticket.update({
      where: { id: x.id },
      data: { status: "WAITING", calledAt: new Date() },
    });
    const customer = await t.customer.findUniqueOrThrow({
      where: { id: x.booking.customerId },
    });
    await enqueue(
      t,
      `call:${x.id}:${x.cutterId}:${x.serial}`,
      customer.phone,
      `Ticket ${x.serial}: your cutter is ready. Please check in at the salon.`,
    );
  });
}
export async function completeTicketService(
  a: Actor,
  id: string,
  serviceId: string,
) {
  await tx(async (t) => {
    const x = await t.ticket.findUniqueOrThrow({
      where: { id: id },
    });
    check(x.cutterId === a.id, "Forbidden", 403);
    check(x.status === "SERVING", "Ticket must be serving", 409);
    await t.ticketService.update({
      where: {
        ticketId_serviceId: { ticketId: x.id, serviceId: serviceId },
      },
      data: { completedAt: new Date() },
    });
  });
}
export async function getCutterQueue(
  date: validation.GetCutterQueueDateInput,
  id: string,
) {
  const c = await db.staff.findUnique({ where: { id: id } });
  check(c?.active && c.role === "CUTTER", "Cutter not found", 404);
  const q = await queue(c.id, date);
  return {
    currentSerial: q.currentSerial,
    waiting: q.waiting,
    estimatedWait: q.estimatedWait,
    date,
    projected: date !== today(),
  };
}
export async function createBooking(input: validation.CreateBookingBodyInput) {
  return await create(input);
}
export async function createManualBooking(
  a: Actor,
  input: validation.CreateManualBookingBodyInput,
) {
  return await create(input, a);
}
export async function getBooking(id: string, accessToken: string | undefined) {
  const b = await db.booking.findFirst({
    where: { id: id, tokenHash: hashBookingToken(accessToken) },
    select: {
      id: true,
      date: true,
      tickets: { include: { lines: true, payment: true, transfers: true } },
    },
  });
  check(b, "Booking not found", 404);
  const tickets = await Promise.all(
    b.tickets.map(async (t) => {
      const q = await queue(t.cutterId, t.date);
      return {
        ...t,
        eta:
          t.status === "SERVING"
            ? 0
            : (q.estimates.find((e) => e.id === t.id)?.eta ?? null),
      };
    }),
  );
  return { ...b, tickets };
}
export async function updateTicketServices(
  b: validation.UpdateTicketServicesBodyInput,
  a: Actor | undefined,
  accessToken: string | undefined,
  id: string,
) {
  const result = await tx(async (t) => {
    const ticket = await authorizedTicket(t, id, accessToken, a);
    check(
      ticket.status === "BOOKED" ||
        ticket.status === "WAITING" ||
        (a && ticket.status === "SERVING"),
      "Cannot modify at this stage",
      409,
    );
    check(ticket.cutter.salonId, "Missing salon");
    check(
      ticket.lines
        .filter((l) => l.completedAt)
        .every((l) => b.serviceIds.includes(l.serviceId)),
      "Cannot remove a completed service",
      409,
    );
    const ls = await lines(
      t,
      ticket.cutter.salonId,
      b.serviceIds,
      ticket.lines,
    );
    await capacity(
      t,
      ticket.cutterId,
      ticket.date,
      totals(ls).minutes,
      1,
      ticket.id,
    );
    await t.ticketService.deleteMany({ where: { ticketId: ticket.id } });
    await t.audit.create({
      data: {
        actor: a?.id ?? ticket.booking.customerId,
        action: "SERVICES_CHANGED",
        target: ticket.id,
      },
    });
    return t.ticket.update({
      where: { id: ticket.id },
      data: {
        ...totals(ls),
        lines: {
          create: ls.map((l) => ({
            serviceId: l.serviceId,
            name: l.name,
            price: l.price,
            minutes: l.minutes,
            completedAt: ticket.lines.find(
              (old) => old.serviceId === l.serviceId,
            )?.completedAt,
          })),
        },
      },
      include: { lines: true },
    });
  });
  return result;
}
export async function cancelTicket(
  a: Actor | undefined,
  accessToken: string | undefined,
  id: string,
) {
  await tx(async (t) => {
    const ticket = await authorizedTicket(t, id, accessToken, a);
    check(
      ticket.status === "BOOKED" || ticket.status === "WAITING",
      "Cannot cancel",
      409,
    );
    await t.ticket.update({
      where: { id: ticket.id },
      data: { status: "CANCELLED" },
    });
    const customer = await t.customer.findUniqueOrThrow({
      where: { id: ticket.booking.customerId },
    });
    await enqueue(
      t,
      `cancel:${ticket.id}`,
      customer.phone,
      `Ticket ${ticket.serial} on ${ticket.date} cancelled.`,
    );
  });
}
export async function getStaffQueue(
  a: Actor,
  date: validation.GetStaffQueueDateInput,
) {
  return await db.ticket.findMany({
    where: {
      date,
      cutter: a.role === "CUTTER" ? { id: a.id } : { salonId: a.salonId },
      status: { in: ["BOOKED", "WAITING", "SERVING"] },
    },
    include: { lines: true },
    orderBy: [{ cutterId: "asc" }, { serial: "asc" }],
  });
}
export async function startTicket(a: Actor, id: string) {
  await tx(async (t) => {
    const x = await t.ticket.findUniqueOrThrow({
      where: { id: id },
    });
    check(x.cutterId === a.id, "Forbidden", 403);
    check(
      x.date === today() && (x.status === "BOOKED" || x.status === "WAITING"),
      "Invalid status or date",
      409,
    );
    check(
      (await t.ticket.count({
        where: { cutterId: a.id, status: "SERVING" },
      })) === 0,
      "Already serving",
      409,
    );
    const cutter = await t.staff.findUniqueOrThrow({
      where: { id: a.id },
      include: { salon: true },
    });
    check(
      cutter.available &&
        cutter.salon &&
        new Date() >= businessTime(x.date, cutter.salon.openingTime) &&
        new Date() < businessTime(x.date, cutter.salon.closingTime),
      "Outside working hours or cutter unavailable",
      409,
    );
    check(
      (await t.ticket.count({
        where: {
          cutterId: a.id,
          date: x.date,
          serial: { lt: x.serial },
          status: { in: ["BOOKED", "WAITING"] },
        },
      })) === 0,
      "Serve tickets in queue order",
      409,
    );
    await t.ticket.update({
      where: { id: x.id },
      data: {
        status: "SERVING",
        startedAt: new Date(),
        checkedInAt: x.checkedInAt ?? new Date(),
      },
    });
  });
}
export async function completeTicket(a: Actor, id: string) {
  const result = await tx(async (t) => {
    const x = await t.ticket.findUniqueOrThrow({
      where: { id: id },
    });
    check(x.cutterId === a.id, "Forbidden", 403);
    check(x.status === "SERVING", "Not serving", 409);
    await t.ticketService.updateMany({
      where: { ticketId: x.id, completedAt: null },
      data: { completedAt: new Date() },
    });
    const b = await t.booking.findUniqueOrThrow({
      where: { id: x.bookingId },
      include: { customer: true },
    });
    await enqueue(
      t,
      `complete:${x.id}`,
      b.customer.phone,
      `Ticket ${x.serial} completed. You can now rate your service.`,
    );
    return t.ticket.update({
      where: { id: x.id },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
  });
  return result;
}
export async function proposeTransfer(
  a: Actor,
  b: validation.ProposeTransferBodyInput,
  accessToken: string | undefined,
  id: string,
) {
  const result = await tx(async (t) => {
    const x = await authorizedTicket(t, id, accessToken, a);
    check(
      x.status === "BOOKED" || x.status === "WAITING",
      "Invalid status",
      409,
    );
    const c = await t.staff.findUniqueOrThrow({ where: { id: b.toCutterId } });
    check(
      c.role === "CUTTER" &&
        c.active &&
        c.available &&
        c.salonId === x.cutter.salonId &&
        c.id !== x.cutterId,
      "Invalid target cutter",
    );
    const customer = await t.customer.findUniqueOrThrow({
      where: { id: x.booking.customerId },
    });
    await enqueue(
      t,
      `proposal:${x.id}:${c.id}:${x.serial}`,
      customer.phone,
      `Transfer requested for ticket ${x.serial}. Open your booking to accept or decline.`,
    );
    return t.transfer.create({
      data: {
        ticketId: x.id,
        managerId: a.id,
        fromCutterId: x.cutterId,
        toCutterId: c.id,
        oldSerial: x.serial,
        reason: b.reason,
      },
    });
  });
  return result;
}
export async function consentToTransfer(
  b: validation.ConsentToTransferBodyInput,
  id: string,
  accessToken: string | undefined,
) {
  await tx(async (t) => {
    const x = await t.transfer.findUniqueOrThrow({
      where: { id: id },
      include: { ticket: { include: { booking: true } } },
    });
    check(
      x.ticket.booking.tokenHash === hashBookingToken(accessToken),
      "Forbidden",
      403,
    );
    check(x.consent === "PENDING", "Already decided", 409);
    await t.transfer.update({
      where: { id: x.id },
      data: {
        consent: b.accept ? "ACCEPTED" : "REJECTED",
        consentAt: new Date(),
      },
    });
  });
}
export async function executeTransfer(a: Actor, id: string) {
  const result = await tx(async (t) => {
    const x = await t.transfer.findUniqueOrThrow({
      where: { id: id },
      include: { ticket: { include: { cutter: true } } },
    });
    scope(a, x.ticket.cutter.salonId);
    check(
      x.consent === "ACCEPTED" &&
        x.ticket.cutterId === x.fromCutterId &&
        x.ticket.serial === x.oldSerial &&
        (x.ticket.status === "BOOKED" || x.ticket.status === "WAITING"),
      "Consent or assignment invalid",
      409,
    );
    const c = await t.staff.findUniqueOrThrow({ where: { id: x.toCutterId } });
    check(
      c.active && c.available && c.role === "CUTTER" && c.salonId === a.salonId,
      "Target unavailable",
      409,
    );
    await capacity(t, c.id, x.ticket.date, x.ticket.minutes, 1);
    const serial = await nextSerial(t, c.id, x.ticket.date);
    await t.ticket.update({
      where: { id: x.ticketId },
      data: { cutterId: c.id, serial, status: "BOOKED", calledAt: null },
    });
    await t.transfer.update({
      where: { id: x.id },
      data: { consent: "EXECUTED", newSerial: serial },
    });
    await t.audit.create({
      data: { actor: a.id, action: "TRANSFER", target: x.ticketId },
    });
    const b = await t.booking.findUniqueOrThrow({
      where: { id: x.ticket.bookingId },
      include: { customer: true },
    });
    await enqueue(
      t,
      `transfer:${x.id}`,
      b.customer.phone,
      `Transfer completed. Your new ticket number is ${serial}.`,
    );
    return { ticketId: x.ticketId, cutterId: c.id, serial };
  });
  return result;
}
