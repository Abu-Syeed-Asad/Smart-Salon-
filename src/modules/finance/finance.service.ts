import { Prisma } from "@prisma/client";
import type { Actor } from "../../shared/core.js";
import { check, db, scope, tx } from "../../shared/core.js";
import { enqueue } from "../../shared/notifications.js";
import type * as validation from "./finance.schema.js";

export async function createPayout(
  a: Actor,
  b: validation.CreatePayoutBodyInput,
  id: string,
) {
  const result = await tx(async (t) => {
    const s = await t.staff.findUniqueOrThrow({ where: { id: id } });
    scope(a, s.salonId);
    check(s.salonId && s.role !== "ADMIN", "Invalid salary recipient");
    const amount = b.amount ? new Prisma.Decimal(b.amount) : s.salary;
    check(amount.gt(0), "Salary must be positive");
    const payout = await t.salaryPayout.create({
      data: {
        staffId: s.id,
        salonId: s.salonId,
        period: b.period,
        amount,
        recordedBy: a.id,
      },
    });
    await t.audit.create({
      data: { actor: a.id, action: "SALARY_PAID", target: payout.id },
    });
    return payout;
  });
  return result;
}
export async function listPayouts(a: Actor, id: string) {
  const s = await db.staff.findUniqueOrThrow({ where: { id: id } });
  scope(a, s.salonId);
  return await db.salaryPayout.findMany({
    where: { staffId: s.id },
    orderBy: { period: "desc" },
    take: 100,
  });
}
export async function getReport(
  a: Actor,
  salonId: string | null,
  dates: ReturnType<typeof validation.toDateRange>,
) {
  check(salonId, "Salon required");
  scope(a, salonId);
  const [services, payments, expenses, payouts, methods] = await Promise.all([
    db.ticket.aggregate({
      where: { cutter: { salonId }, status: "COMPLETED", completedAt: dates },
      _sum: { total: true },
    }),
    db.payment.aggregate({
      where: { ticket: { cutter: { salonId } }, createdAt: dates },
      _sum: { amount: true },
    }),
    db.expense.aggregate({
      where: { salonId, createdAt: dates },
      _sum: { amount: true },
    }),
    db.salaryPayout.aggregate({
      where: { salonId, createdAt: dates },
      _sum: { amount: true },
    }),
    db.payment.groupBy({
      by: ["method"],
      where: { ticket: { cutter: { salonId } }, createdAt: dates },
      _sum: { amount: true },
      _count: true,
    }),
  ]);
  const collected = payments._sum.amount ?? new Prisma.Decimal(0),
    spent = expenses._sum.amount ?? new Prisma.Decimal(0),
    salaries = payouts._sum.amount ?? new Prisma.Decimal(0);
  return {
    range: dates,
    serviceRevenue: services._sum.total ?? "0",
    collected,
    expenses: spent,
    salaryPaid: salaries,
    netCashFlow: collected.minus(spent).minus(salaries),
    paymentMethods: methods,
  };
}
export async function listExpenses(
  a: Actor,
  salonId: string | null,
  page: validation.ListExpensesPageInput,
  createdAt: ReturnType<typeof validation.toDateRange>,
) {
  check(salonId, "Salon required");
  scope(a, salonId);
  const args = {
    orderBy: { createdAt: "desc" as const },
    skip: (page - 1) * 50,
    take: 50,
  };
  return await db.expense.findMany({ ...args, where: { salonId, createdAt } });
}
export async function listPayments(
  a: Actor,
  salonId: string | null,
  page: validation.ListPaymentsPageInput,
  createdAt: ReturnType<typeof validation.toDateRange>,
) {
  check(salonId, "Salon required");
  scope(a, salonId);
  const args = {
    orderBy: { createdAt: "desc" as const },
    skip: (page - 1) * 50,
    take: 50,
  };
  return await db.payment.findMany({
    ...args,
    where: { ticket: { cutter: { salonId } }, createdAt },
  });
}
export async function getInvoice(a: Actor, id: string) {
  const x = await db.ticket.findUniqueOrThrow({
    where: { id: id },
    include: {
      cutter: { select: { salonId: true } },
      lines: true,
      payment: true,
    },
  });
  scope(a, x.cutter.salonId);
  return x;
}
export async function recordPayment(
  a: Actor,
  b: validation.RecordPaymentBodyInput,
  id: string,
) {
  check(
    b.method === "CASH" || b.reference,
    "Mobile banking reference required",
  );
  const payment = await tx(async (t) => {
    const x = await t.ticket.findUniqueOrThrow({
      where: { id: id },
      include: { cutter: true },
    });
    scope(a, x.cutter.salonId);
    check(x.status === "COMPLETED", "Payment only after completion", 409);
    const p = await t.payment.create({
      data: {
        ticketId: x.id,
        amount: x.total,
        method: b.method,
        reference: b.method === "CASH" ? null : b.reference,
        recordedBy: a.id,
      },
    });
    await t.audit.create({
      data: { actor: a.id, action: "PAYMENT_RECORDED", target: p.id },
    });
    const booking = await t.booking.findUniqueOrThrow({
      where: { id: x.bookingId },
      include: { customer: true },
    });
    await enqueue(
      t,
      `payment:${p.id}`,
      booking.customer.phone,
      `Payment received: BDT ${p.amount.toFixed(2)} for ticket ${x.serial}.`,
    );
    return p;
  });
  return payment;
}
export async function updateSalary(
  b: validation.UpdateSalaryBodyInput,
  id: string,
) {
  const s = await db.staff.update({
    where: { id: id },
    data: b,
    select: { id: true, salary: true },
  });
  return s;
}
export async function createExpense(
  a: Actor,
  b: validation.CreateExpenseBodyInput,
) {
  check(a.salonId, "No assigned salon", 403);
  return await db.expense.create({
    data: { ...b, salonId: a.salonId, recordedBy: a.id },
  });
}
export async function getSummary(a: Actor, salonId: string | null) {
  check(salonId, "No salon");
  scope(a, salonId);
  const [revenue, collected, expenses, salaries] = await Promise.all([
    db.ticket.aggregate({
      where: { cutter: { salonId }, status: "COMPLETED" },
      _sum: { total: true },
    }),
    db.payment.aggregate({
      where: { ticket: { cutter: { salonId } } },
      _sum: { amount: true },
    }),
    db.expense.aggregate({ where: { salonId }, _sum: { amount: true } }),
    db.staff.aggregate({
      where: { salonId, active: true },
      _sum: { salary: true },
    }),
  ]);
  return {
    lifetimeServiceRevenue: revenue._sum.total ?? "0",
    lifetimeCollected: collected._sum.amount ?? "0",
    lifetimeExpenses: expenses._sum.amount ?? "0",
    currentMonthlySalaryCommitment: salaries._sum.salary ?? "0",
  };
}
