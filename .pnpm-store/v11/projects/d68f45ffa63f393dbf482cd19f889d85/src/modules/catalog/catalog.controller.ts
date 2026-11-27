import { getValidated } from "../../middlewares/validateRequest.js";
import { actor } from "../../shared/core.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as schemas from "./catalog.schema.js";
import * as service from "./catalog.service.js";
export const listSalons = catchAsync(async (_req, res) => {
  sendResponse(res, {
    statusCode: 200,
    message: "Salons retrieved successfully",
    data: await service.listSalons(),
  });
});
export const createSalon = catchAsync(async (req, res) => {
  await actor(req, "ADMIN");
  const input = getValidated(res, schemas.createSalonBodySchema, "body");
  sendResponse(res, {
    statusCode: 201,
    message: "Salon created successfully",
    data: await service.createSalon(input),
  });
});
export const listCutters = catchAsync(async (_req, res) => {
  const { id } = getValidated(res, schemas.listCuttersParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Cutters retrieved successfully",
    data: await service.listCutters(id),
  });
});
export const listServices = catchAsync(async (_req, res) => {
  const { id } = getValidated(res, schemas.listServicesParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Services retrieved successfully",
    data: await service.listServices(id),
  });
});
export const createService = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const input = getValidated(res, schemas.createServiceBodySchema, "body");
  const { id } = getValidated(res, schemas.createServiceParamsSchema, "params");
  sendResponse(res, {
    statusCode: 201,
    message: "Service created successfully",
    data: await service.createService(a, input, id),
  });
});
export const updateService = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const input = getValidated(res, schemas.updateServiceBodySchema, "body");
  const { id } = getValidated(res, schemas.updateServiceParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Service updated successfully",
    data: await service.updateService(a, input, id),
  });
});
export const updateSalon = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const b = getValidated(res, schemas.updateSalonBodySchema, "body");
  const { id } = getValidated(res, schemas.updateSalonParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Salon updated successfully",
    data: await service.updateSalon(a, b, id),
  });
});
export const archiveService = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const { id } = getValidated(
    res,
    schemas.archiveServiceParamsSchema,
    "params",
  );
  await service.archiveService(a, id);
  sendResponse(res, { statusCode: 204, message: "Operation completed" });
});
