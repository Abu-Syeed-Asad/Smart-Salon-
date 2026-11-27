import { validateRequest } from "../../middlewares/validateRequest.js";
import * as schemas from "./booking.schema.js";
export const checkInValidation = validateRequest({
  params: schemas.checkInParamsSchema,
});
export const callTicketValidation = validateRequest({
  params: schemas.callTicketParamsSchema,
});
export const completeTicketServiceValidation = validateRequest({
  params: schemas.completeTicketServiceParamsSchema,
});
export const getCutterQueueValidation = validateRequest({
  params: schemas.getCutterQueueParamsSchema,
  query: schemas.getCutterQueueQuerySchema,
});
export const createBookingValidation = validateRequest({
  body: schemas.createBookingBodySchema,
});
export const createManualBookingValidation = validateRequest({
  body: schemas.createManualBookingBodySchema,
});
export const getBookingValidation = validateRequest({
  params: schemas.getBookingParamsSchema,
});
export const updateTicketServicesValidation = validateRequest({
  body: schemas.updateTicketServicesBodySchema,
  params: schemas.updateTicketServicesParamsSchema,
});
export const cancelTicketValidation = validateRequest({
  params: schemas.cancelTicketParamsSchema,
});
export const getStaffQueueValidation = validateRequest({
  query: schemas.getStaffQueueQuerySchema,
});
export const startTicketValidation = validateRequest({
  params: schemas.startTicketParamsSchema,
});
export const completeTicketValidation = validateRequest({
  params: schemas.completeTicketParamsSchema,
});
export const proposeTransferValidation = validateRequest({
  body: schemas.proposeTransferBodySchema,
  params: schemas.proposeTransferParamsSchema,
});
export const consentToTransferValidation = validateRequest({
  body: schemas.consentToTransferBodySchema,
  params: schemas.consentToTransferParamsSchema,
});
export const executeTransferValidation = validateRequest({
  params: schemas.executeTransferParamsSchema,
});
