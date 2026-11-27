import { Router } from "express";
import * as controller from "./catalog.controller.js";
import * as validation from "./catalog.validation.js";
export const catalog = Router();
catalog.get("/salons", controller.listSalons);
catalog.post(
  "/salons",
  validation.createSalonValidation,
  controller.createSalon,
);
catalog.get(
  "/salons/:id/cutters",
  validation.listCuttersValidation,
  controller.listCutters,
);
catalog.get(
  "/salons/:id/services",
  validation.listServicesValidation,
  controller.listServices,
);
catalog.post(
  "/salons/:id/services",
  validation.createServiceValidation,
  controller.createService,
);
catalog.patch(
  "/services/:id",
  validation.updateServiceValidation,
  controller.updateService,
);
catalog.patch(
  "/salons/:id",
  validation.updateSalonValidation,
  controller.updateSalon,
);
catalog.delete(
  "/services/:id",
  validation.archiveServiceValidation,
  controller.archiveService,
);
