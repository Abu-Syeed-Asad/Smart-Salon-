import { Router } from "express";
import { booking } from "./modules/booking/booking.route.js";
import { catalog } from "./modules/catalog/catalog.route.js";
import { dashboard } from "./modules/dashboard/dashboard.route.js";
import { finance } from "./modules/finance/finance.route.js";
import { inventory } from "./modules/inventory/inventory.route.js";
import { notifications } from "./modules/notifications/notifications.route.js";
import { reviews } from "./modules/reviews/reviews.route.js";
import { staff } from "./modules/staff/staff.route.js";

export const index = Router();

index.use("/api/v1/staff", staff);
index.use("/api/v1", catalog);
index.use("/api/v1", booking);
index.use("/api/v1/finance", finance);
index.use("/api/v1/inventory", inventory);
index.use("/api/v1", reviews);
index.use("/api/v1/dashboard", dashboard);
index.use("/api/v1/notifications", notifications);
