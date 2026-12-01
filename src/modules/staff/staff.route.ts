import { Router } from "express";
import * as controller from "./staff.controller.js";
import * as validation from "./staff.validation.js";
export const staff = Router();
staff.post("/", validation.createStaffValidation, controller.createStaff);
staff.get("/", controller.listStaff);
staff.patch("/:id", validation.updateStaffValidation, controller.updateStaff);
staff.delete(
  "/:id",
  validation.deactivateStaffValidation,
  controller.deactivateStaff,
);
