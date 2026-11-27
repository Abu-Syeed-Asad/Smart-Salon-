import { Router } from "express";
import * as controller from "./finance.controller.js";
import * as validation from "./finance.validation.js";
export const finance = Router();
finance.post(
  "/staff/:id/payouts",
  validation.createPayoutValidation,
  controller.createPayout,
);
finance.get(
  "/staff/:id/payouts",
  validation.listPayoutsValidation,
  controller.listPayouts,
);
finance.get("/reports", validation.getReportValidation, controller.getReport);
finance.get(
  "/expenses",
  validation.listExpensesValidation,
  controller.listExpenses,
);
finance.get(
  "/payments",
  validation.listPaymentsValidation,
  controller.listPayments,
);
finance.get(
  "/tickets/:id/invoice",
  validation.getInvoiceValidation,
  controller.getInvoice,
);
finance.post(
  "/tickets/:id/payment",
  validation.recordPaymentValidation,
  controller.recordPayment,
);
finance.patch(
  "/staff/:id/salary",
  validation.updateSalaryValidation,
  controller.updateSalary,
);
finance.post(
  "/expenses",
  validation.createExpenseValidation,
  controller.createExpense,
);
finance.get("/summary", validation.getSummaryValidation, controller.getSummary);
