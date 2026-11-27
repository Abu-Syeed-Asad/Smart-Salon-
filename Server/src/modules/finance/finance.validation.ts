import { validateRequest } from "../../middlewares/validateRequest.js";
import * as schemas from "./finance.schema.js";
export const createPayoutValidation = validateRequest({
  body: schemas.createPayoutBodySchema,
  params: schemas.createPayoutParamsSchema,
});
export const listPayoutsValidation = validateRequest({
  params: schemas.listPayoutsParamsSchema,
});
export const getReportValidation = validateRequest({
  query: schemas.getReportQuerySchema,
});
export const listExpensesValidation = validateRequest({
  query: schemas.listExpensesQuerySchema,
});
export const listPaymentsValidation = validateRequest({
  query: schemas.listPaymentsQuerySchema,
});
export const getInvoiceValidation = validateRequest({
  params: schemas.getInvoiceParamsSchema,
});
export const recordPaymentValidation = validateRequest({
  body: schemas.recordPaymentBodySchema,
  params: schemas.recordPaymentParamsSchema,
});
export const updateSalaryValidation = validateRequest({
  body: schemas.updateSalaryBodySchema,
  params: schemas.updateSalaryParamsSchema,
});
export const createExpenseValidation = validateRequest({
  body: schemas.createExpenseBodySchema,
});
export const getSummaryValidation = validateRequest({
  query: schemas.getSummaryQuerySchema,
});
