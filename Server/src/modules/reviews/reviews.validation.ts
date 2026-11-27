import { validateRequest } from "../../middlewares/validateRequest.js";
import * as schemas from "./reviews.schema.js";
export const createReviewValidation = validateRequest({
  body: schemas.createReviewBodySchema,
  params: schemas.createReviewParamsSchema,
});
export const listReviewsValidation = validateRequest({
  params: schemas.listReviewsParamsSchema,
  query: schemas.listReviewsQuerySchema,
});
