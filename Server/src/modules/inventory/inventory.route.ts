import { Router } from "express";
import * as controller from "./inventory.controller.js";
import * as validation from "./inventory.validation.js";
export const inventory = Router();
inventory.patch(
  "/:id",
  validation.updateProductValidation,
  controller.updateProduct,
);
inventory.get(
  "/:id/movements",
  validation.listMovementsValidation,
  controller.listMovements,
);
inventory.get("/", controller.listProducts);
inventory.post(
  "/",
  validation.createProductValidation,
  controller.createProduct,
);
inventory.post(
  "/:id/movements",
  validation.recordMovementValidation,
  controller.recordMovement,
);
