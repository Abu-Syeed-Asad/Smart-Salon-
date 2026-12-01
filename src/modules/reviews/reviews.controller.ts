import { getValidated } from "../../middlewares/validateRequest.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as schemas from "./reviews.schema.js";
import * as service from "./reviews.service.js";
export const createReview = catchAsync(async (req, res) => {
  const b = getValidated(res, schemas.createReviewBodySchema, "body");
  const { id } = getValidated(res, schemas.createReviewParamsSchema, "params");
  sendResponse(res, {
    statusCode: 201,
    message: "Review created successfully",
    data: await service.createReview(b, id, req.header("x-booking-token")),
  });
});
export const listReviews = catchAsync(async (_req, res) => {
  const page = getValidated(res, schemas.listReviewsQuerySchema, "query").page;
  const { id } = getValidated(res, schemas.listReviewsParamsSchema, "params");
  sendResponse(res, {
    statusCode: 200,
    message: "Reviews retrieved successfully",
    data: await service.listReviews(page, id),
  });
});
