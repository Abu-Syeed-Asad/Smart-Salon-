import { getValidated } from "../../middlewares/validateRequest.js";
import { actor } from "../../shared/core.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as schemas from "./inventory.schema.js";
import * as service from "./inventory.service.js";
export const updateProduct = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER");
  const b = getValidated(res, schemas.updateProductBodySchema, "body");
  const { id } = getValidated(res, schemas.updateProductParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Product updated successfully",
    data: await service.updateProduct(a, b, id),
  });
});
export const listMovements = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER");
  const page = getValidated(
    res,
    schemas.listMovementsQuerySchema,
    "query",
  ).page;
  const { id } = getValidated(res, schemas.listMovementsParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Movements retrieved successfully",
    data: await service.listMovements(a, page, id),
  });
});
export const listProducts = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER");
  sendResponse(res, {
    statusCode: 200,
    message: "Products retrieved successfully",
    data: await service.listProducts(a),
  });
});
export const createProduct = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER");
  const b = getValidated(res, schemas.createProductBodySchema, "body");
  sendResponse(res, {
    statusCode: 201,
    message: "Product created successfully",
    data: await service.createProduct(a, b),
  });
});
export const recordMovement = catchAsync(async (req, res) => {
  const a = await actor(req, "MANAGER");
  const b = getValidated(res, schemas.recordMovementBodySchema, "body");
  const { id } = getValidated(
    res,
    schemas.recordMovementParamsSchema,
    "params",
  );
  sendResponse(res, {
    statusCode: 200,
    message: "Movement recorded successfully",
    data: await service.recordMovement(a, b, id),
  });
});
