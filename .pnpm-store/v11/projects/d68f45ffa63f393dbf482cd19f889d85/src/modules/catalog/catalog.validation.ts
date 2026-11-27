import { validateRequest } from "../../middlewares/validateRequest.js";
import * as schemas from "./catalog.schema.js";
export const createSalonValidation = validateRequest({
  body: schemas.createSalonBodySchema,
});
export const listCuttersValidation = validateRequest({
  params: schemas.listCuttersParamsSchema,
});
export const listServicesValidation = validateRequest({
  params: schemas.listServicesParamsSchema,
});
export const createServiceValidation = validateRequest({
  body: schemas.createServiceBodySchema,
  params: schemas.createServiceParamsSchema,
});
export const updateServiceValidation = validateRequest({
  body: schemas.updateServiceBodySchema,
  params: schemas.updateServiceParamsSchema,
});
export const updateSalonValidation = validateRequest({
  body: schemas.updateSalonBodySchema,
  params: schemas.updateSalonParamsSchema,
});
export const archiveServiceValidation = validateRequest({
  params: schemas.archiveServiceParamsSchema,
});
