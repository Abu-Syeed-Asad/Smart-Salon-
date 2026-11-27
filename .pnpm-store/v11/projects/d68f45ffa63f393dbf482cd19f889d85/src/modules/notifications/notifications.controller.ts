import { getValidated } from "../../middlewares/validateRequest.js";
import { actor } from "../../shared/core.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as schemas from "./notifications.schema.js";
import * as service from "./notifications.service.js";
export const listNotifications = catchAsync(async (req, res) => {
  await actor(req, "ADMIN");
  sendResponse(res, {
    statusCode: 200,
    message: "Notifications retrieved successfully",
    data: await service.listNotifications(),
  });
});
export const retryNotification = catchAsync(async (req, res) => {
  await actor(req, "ADMIN");
  const { id } = getValidated(
    res,
    schemas.retryNotificationParamsSchema,
    "params",
  );
  await service.retryNotification(id);
  sendResponse(res, { statusCode: 204, message: "Operation completed" });
});
