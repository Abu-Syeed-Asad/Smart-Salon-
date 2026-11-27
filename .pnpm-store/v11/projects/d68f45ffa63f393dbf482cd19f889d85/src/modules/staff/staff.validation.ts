import { validateRequest } from "../../middlewares/validateRequest.js";
import * as schemas from "./staff.schema.js";
export const createStaffValidation = validateRequest({
  body: schemas.createStaffBodySchema,
});
export const updateStaffValidation = validateRequest({
  body: schemas.updateStaffBodySchema,
  params: schemas.updateStaffParamsSchema,
});
export const deactivateStaffValidation = validateRequest({
  params: schemas.deactivateStaffParamsSchema,
});
