import { validateRequest } from "../../middlewares/validateRequest.js";
import * as schemas from "./inventory.schema.js";
export const updateProductValidation = validateRequest({
  body: schemas.updateProductBodySchema,
  params: schemas.updateProductParamsSchema,
});
export const listMovementsValidation = validateRequest({
  params: schemas.listMovementsParamsSchema,
  query: schemas.listMovementsQuerySchema,
});
export const createProductValidation = validateRequest({
  body: schemas.createProductBodySchema,
});
export const recordMovementValidation = validateRequest({
  body: schemas.recordMovementBodySchema,
  params: schemas.recordMovementParamsSchema,
});
