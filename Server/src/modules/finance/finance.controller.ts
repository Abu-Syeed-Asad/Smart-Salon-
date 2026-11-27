import { getValidated } from "../../middlewares/validateRequest.js";
import { actor } from "../../shared/core.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as schemas from "./finance.schema.js";
import * as service from "./finance.service.js";
export const createPayout = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const b = getValidated(res, schemas.createPayoutBodySchema, "body");
  const { id } = getValidated(res, schemas.createPayoutParamsSchema, "params");
  sendResponse(res, {
    statusCode: 201,
    message: "Payout created successfully",
    data: await service.createPayout(a, b, id),
  });
});
export const listPayouts = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const { id } = getValidated(res, schemas.listPayoutsParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Payouts retrieved successfully",
    data: await service.listPayouts(a, id),
  });
});
export const getReport = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const salonId =
    a.role === "ADMIN"
      ? (getValidated(res, schemas.getReportQuerySchema, "query").salonId ??
        null)
      : a.salonId;
  const dates = schemas.toDateRange(
    getValidated(res, schemas.getReportQuerySchema, "query"),
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Report retrieved successfully",
    data: await service.getReport(a, salonId, dates),
  });
});
export const listExpenses = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const salonId =
    a.role === "ADMIN"
      ? (getValidated(res, schemas.listExpensesQuerySchema, "query").salonId ??
        null)
      : a.salonId;
  const page = getValidated(res, schemas.listExpensesQuerySchema, "query").page,
    createdAt = schemas.toDateRange(
      getValidated(res, schemas.listExpensesQuerySchema, "query"),
    );
  sendResponse(res, {
    statusCode: 200,
    message: "Expenses retrieved successfully",
    data: await service.listExpenses(a, salonId, page, createdAt),
  });
});
export const listPayments = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const salonId =
    a.role === "ADMIN"
      ? (getValidated(res, schemas.listPaymentsQuerySchema, "query").salonId ??
        null)
      : a.salonId;
  const page = getValidated(res, schemas.listPaymentsQuerySchema, "query").page,
    createdAt = schemas.toDateRange(
      getValidated(res, schemas.listPaymentsQuerySchema, "query"),
    );
  sendResponse(res, {
    statusCode: 200,
    message: "Payments retrieved successfully",
    data: await service.listPayments(a, salonId, page, createdAt),
  });
});
export const getInvoice = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const { id } = getValidated(res, schemas.getInvoiceParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Invoice retrieved successfully",
    data: await service.getInvoice(a, id),
  });
});
export const recordPayment = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER");
  const b = getValidated(res, schemas.recordPaymentBodySchema, "body");
  const { id } = getValidated(res, schemas.recordPaymentParamsSchema, "params");
  sendResponse(res, {
    statusCode: 201,
    message: "Payment recorded successfully",
    data: await service.recordPayment(a, b, id),
  });
});
export const updateSalary = catchAsync(async (req, res) => {
  await actor(req, "ADMIN");
  const b = getValidated(res, schemas.updateSalaryBodySchema, "body");
  const { id } = getValidated(res, schemas.updateSalaryParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Salary updated successfully",
    data: await service.updateSalary(b, id),
  });
});
export const createExpense = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER");
  const b = getValidated(res, schemas.createExpenseBodySchema, "body");
  sendResponse(res, {
    statusCode: 201,
    message: "Expense created successfully",
    data: await service.createExpense(a, b),
  });
});
export const getSummary = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const salonId =
    a.role === "ADMIN"
      ? (getValidated(res, schemas.getSummaryQuerySchema, "query").salonId ??
        null)
      : a.salonId;
  sendResponse(res, {
    statusCode: 200,
    message: "Summary retrieved successfully",
    data: await service.getSummary(a, salonId),
  });
});
