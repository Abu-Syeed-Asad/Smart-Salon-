import { validateRequest } from "../../middlewares/validateRequest.js";
import * as schemas from "./dashboard.schema.js";
export const getDashboardValidation = validateRequest({
  query: schemas.getDashboardQuerySchema,
});
