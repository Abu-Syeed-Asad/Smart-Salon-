import { Router } from "express";
import * as controller from "./notifications.controller.js";
import * as validation from "./notifications.validation.js";
export const notifications = Router();
notifications.get("/", controller.listNotifications);
notifications.post(
  "/:id/retry",
  validation.retryNotificationValidation,
  controller.retryNotification,
);
