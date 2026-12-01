import { getValidated } from "../../middlewares/validateRequest.js";
import { actor } from "../../shared/core.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as schemas from "./booking.schema.js";
import * as service from "./booking.service.js";
export const checkIn = catchAsync(async (req, res) => {
  const a = req.headers.authorization ? await actor(req, "MANAGER") : undefined;
  const { id } = getValidated(res, schemas.checkInParamsSchema, "params");
  await service.checkIn(a, req.header("x-booking-token"), id);
  sendResponse(res, { statusCode: 204, message: "Operation completed" });
});
export const callTicket = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER", "CUTTER");
  const { id } = getValidated(res, schemas.callTicketParamsSchema, "params");
  await service.callTicket(a, req.header("x-booking-token"), id);
  sendResponse(res, { statusCode: 204, message: "Operation completed" });
});
export const completeTicketService = catchAsync(async (req, res) => {
  const a = await actor(req, "CUTTER");
  const { id, serviceId } = getValidated(
    res,
    schemas.completeTicketServiceParamsSchema,
    "params",
  );
  await service.completeTicketService(a, id, serviceId);
  sendResponse(res, { statusCode: 204, message: "Operation completed" });
});
export const getCutterQueue = catchAsync(async (_req, res) => {
  const date = getValidated(
    res,
    schemas.getCutterQueueQuerySchema,
    "query",
  ).date;
  const { id } = getValidated(
    res,
    schemas.getCutterQueueParamsSchema,
    "params",
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Cutter Queue retrieved successfully",
    data: await service.getCutterQueue(date, id),
  });
});
export const createBooking = catchAsync(async (_req, res) => {
  const input = getValidated(res, schemas.createBookingBodySchema, "body");
  sendResponse(res, {
    statusCode: 201,
    message: "Booking created successfully",
    data: await service.createBooking(input),
  });
});
export const createManualBooking = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER");
  const input = getValidated(
    res,
    schemas.createManualBookingBodySchema,
    "body",
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Manual Booking created successfully",
    data: await service.createManualBooking(a, input),
  });
});
export const getBooking = catchAsync(async (req, res) => {
  const { id } = getValidated(res, schemas.getBookingParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Booking retrieved successfully",
    data: await service.getBooking(id, req.header("x-booking-token")),
  });
});
export const updateTicketServices = catchAsync(async (req, res) => {
  const b = getValidated(res, schemas.updateTicketServicesBodySchema, "body");
  const a = req.headers.authorization ? await actor(req, "MANAGER") : undefined;
  const { id } = getValidated(
    res,
    schemas.updateTicketServicesParamsSchema,
    "params",
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Ticket Services updated successfully",
    data: await service.updateTicketServices(
      b,
      a,
      req.header("x-booking-token"),
      id,
    ),
  });
});
export const cancelTicket = catchAsync(async (req, res) => {
  const a = req.headers.authorization ? await actor(req, "MANAGER") : undefined;
  const { id } = getValidated(res, schemas.cancelTicketParamsSchema, "params");
  await service.cancelTicket(a, req.header("x-booking-token"), id);
  sendResponse(res, { statusCode: 204, message: "Operation completed" });
});
export const getStaffQueue = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER", "CUTTER");
  const date = getValidated(
    res,
    schemas.getStaffQueueQuerySchema,
    "query",
  ).date;
  sendResponse(res, {
    statusCode: 200,
    message: "Staff Queue retrieved successfully",
    data: await service.getStaffQueue(a, date),
  });
});
export const startTicket = catchAsync(async (req, res) => {
  const a = await actor(req, "CUTTER");
  const { id } = getValidated(res, schemas.startTicketParamsSchema, "params");
  await service.startTicket(a, id);
  sendResponse(res, { statusCode: 204, message: "Operation completed" });
});
export const completeTicket = catchAsync(async (req, res) => {
  const a = await actor(req, "CUTTER");
  const { id } = getValidated(
    res,
    schemas.completeTicketParamsSchema,
    "params",
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Ticket completed successfully",
    data: await service.completeTicket(a, id),
  });
});
export const proposeTransfer = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER");
  const b = getValidated(res, schemas.proposeTransferBodySchema, "body");
  const { id } = getValidated(
    res,
    schemas.proposeTransferParamsSchema,
    "params",
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Transfer proposed successfully",
    data: await service.proposeTransfer(
      a,
      b,
      req.header("x-booking-token"),
      id,
    ),
  });
});
export const consentToTransfer = catchAsync(async (req, res) => {
  const b = getValidated(res, schemas.consentToTransferBodySchema, "body");
  const { id } = getValidated(
    res,
    schemas.consentToTransferParamsSchema,
    "params",
  );
  await service.consentToTransfer(b, id, req.header("x-booking-token"));
  sendResponse(res, { statusCode: 204, message: "Operation completed" });
});
export const executeTransfer = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER");
  const { id } = getValidated(
    res,
    schemas.executeTransferParamsSchema,
    "params",
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Transfer executed successfully",
    data: await service.executeTransfer(a, id),
  });
});
