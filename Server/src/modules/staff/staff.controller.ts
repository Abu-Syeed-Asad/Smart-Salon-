import { getValidated } from "../../middlewares/validateRequest.js";
import { actor } from "../../shared/core.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as schemas from "./staff.schema.js";
import * as service from "./staff.service.js";
export const createStaff = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const b = getValidated(res, schemas.createStaffBodySchema, "body");
  sendResponse(res, {
    statusCode: 201,
    message: "Staff created successfully",
    data: await service.createStaff(a, b),
  });
});
export const listStaff = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  sendResponse(res, {
    statusCode: 200,
    message: "Staff retrieved successfully",
    data: await service.listStaff(a),
  });
});
export const updateStaff = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const b = getValidated(res, schemas.updateStaffBodySchema, "body");
  const { id } = getValidated(res, schemas.updateStaffParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Staff updated successfully",
    data: await service.updateStaff(a, b, id),
  });
});
export const deactivateStaff = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER");
  const { id } = getValidated(
    res,
    schemas.deactivateStaffParamsSchema,
    "params",
  );
  await service.deactivateStaff(a, id);
  sendResponse(res, { statusCode: 204, message: "Operation completed" });
});
