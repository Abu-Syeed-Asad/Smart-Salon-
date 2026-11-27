import { z } from "zod";
import { today } from "../../shared/date.js";

export const positiveMoney = z
  .string()
  .regex(/^\d{1,10}(\.\d{1,2})?$/)
  .refine((v) => Number(v) > 0, "Amount must be positive");
export const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(v + "T00:00:00Z");
    return Number.isFinite(+d) && d.toISOString().slice(0, 10) === v;
  });
export const dateRangeShape = {
  from: day.default(() => today().slice(0, 7) + "-01"),
  to: day.default(today),
};
export function toDateRange(b: { from: string; to: string }) {
  return {
    gte: new Date(b.from + "T00:00:00+06:00"),
    lt: new Date(+new Date(b.to + "T00:00:00+06:00") + 86400000),
  };
}

export const money = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/);
export const createPayoutBodySchema = z
  .object({
    period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    amount: positiveMoney.optional(),
  })
  .strict();
export const createPayoutParamsSchema = z.object({ id: z.string().uuid() });
export const listPayoutsParamsSchema = z.object({ id: z.string().uuid() });
export const getReportSalonIdSchema = z.string().uuid();
export const listExpensesSalonIdSchema = z.string().uuid();
export const listExpensesPageSchema = z.coerce.number().int().min(1).default(1);
export const listPaymentsSalonIdSchema = z.string().uuid();
export const listPaymentsPageSchema = z.coerce.number().int().min(1).default(1);
export const getInvoiceParamsSchema = z.object({ id: z.string().uuid() });
export const recordPaymentBodySchema = z
  .object({
    method: z.enum(["CASH", "BKASH", "NAGAD", "ROCKET"]),
    reference: z.string().trim().min(1).max(200).optional(),
  })
  .strict()
  .superRefine((payment, ctx) => {
    if (payment.method !== "CASH" && !payment.reference)
      ctx.addIssue({
        code: "custom",
        path: ["reference"],
        message: "Mobile banking reference required",
      });
  });
export const recordPaymentParamsSchema = z.object({ id: z.string().uuid() });
export const updateSalaryBodySchema = z
  .object({ salary: money })
  .strict()
  .refine((value) => Object.keys(value).some((key) => key !== "password"), {
    message: "Provide at least one field to update",
  });
export const updateSalaryParamsSchema = z.object({ id: z.string().uuid() });
export const createExpenseBodySchema = z
  .object({
    amount: money.refine((v) => Number(v) > 0, "Amount must be positive"),
    category: z.string().min(1),
  })
  .strict();
export const getSummarySalonIdSchema = z.string().uuid();
export type PositiveMoneyInput = z.infer<typeof positiveMoney>;
export type DayInput = z.infer<typeof day>;
export type MoneyInput = z.infer<typeof money>;
export type CreatePayoutBodyInput = z.infer<typeof createPayoutBodySchema>;
export type CreatePayoutParamsInput = z.infer<typeof createPayoutParamsSchema>;
export type ListPayoutsParamsInput = z.infer<typeof listPayoutsParamsSchema>;
export type GetReportSalonIdInput = z.infer<typeof getReportSalonIdSchema>;
export type ListExpensesSalonIdInput = z.infer<
  typeof listExpensesSalonIdSchema
>;
export type ListExpensesPageInput = z.infer<typeof listExpensesPageSchema>;
export type ListPaymentsSalonIdInput = z.infer<
  typeof listPaymentsSalonIdSchema
>;
export type ListPaymentsPageInput = z.infer<typeof listPaymentsPageSchema>;
export type GetInvoiceParamsInput = z.infer<typeof getInvoiceParamsSchema>;
export type RecordPaymentBodyInput = z.infer<typeof recordPaymentBodySchema>;
export type RecordPaymentParamsInput = z.infer<
  typeof recordPaymentParamsSchema
>;
export type UpdateSalaryBodyInput = z.infer<typeof updateSalaryBodySchema>;
export type UpdateSalaryParamsInput = z.infer<typeof updateSalaryParamsSchema>;
export type CreateExpenseBodyInput = z.infer<typeof createExpenseBodySchema>;
export type GetSummarySalonIdInput = z.infer<typeof getSummarySalonIdSchema>;

export const getReportQuerySchema = z
  .object({ ...dateRangeShape, salonId: getReportSalonIdSchema.optional() })
  .refine((q) => q.from <= q.to, {
    path: ["to"],
    message: "End date must not precede start date",
  });

export const listExpensesQuerySchema = z
  .object({
    ...dateRangeShape,
    salonId: listExpensesSalonIdSchema.optional(),
    page: listExpensesPageSchema.refine((value) => value <= 10000, {
      message: "Page must be at most 10000",
    }),
  })
  .refine((q) => q.from <= q.to, {
    path: ["to"],
    message: "End date must not precede start date",
  });

export const listPaymentsQuerySchema = z
  .object({
    ...dateRangeShape,
    salonId: listPaymentsSalonIdSchema.optional(),
    page: listPaymentsPageSchema.refine((value) => value <= 10000, {
      message: "Page must be at most 10000",
    }),
  })
  .refine((q) => q.from <= q.to, {
    path: ["to"],
    message: "End date must not precede start date",
  });

export const getSummaryQuerySchema = z.object({
  salonId: getSummarySalonIdSchema.optional(),
});
