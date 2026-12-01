import { validateRequest } from "../../middlewares/validateRequest.js";
import * as schemas from "./notifications.schema.js";
export const retryNotificationValidation = validateRequest({
  params: schemas.retryNotificationParamsSchema,
});
