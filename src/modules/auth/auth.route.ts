import { Router } from "express";
import * as controller from "./auth.controller.js";
import * as validation from "./auth.validation.js";
export const auth = Router();
auth.get("/me", controller.getProfile);
auth.patch("/me", validation.updateProfileValidation, controller.updateProfile);
auth.post("/login", validation.loginValidation, controller.login);
auth.post("/logout", controller.logout);
auth.post(
  "/forgot-password",
  validation.forgotPasswordValidation,
  controller.forgotPassword,
);
auth.post(
  "/reset-password",
  validation.resetPasswordValidation,
  controller.resetPassword,
);
auth.post(
  "/change-password",
  validation.changePasswordValidation,
  controller.changePassword,
);
