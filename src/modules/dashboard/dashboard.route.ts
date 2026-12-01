import { Router } from "express";
import { getDashboard } from "./dashboard.controller.js";
import * as validation from "./dashboard.validation.js";
export const dashboard = Router();
dashboard.get(
  ["/", "/stream"],
  validation.getDashboardValidation,
  getDashboard,
);
