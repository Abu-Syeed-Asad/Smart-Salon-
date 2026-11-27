import { getValidated } from "../../middlewares/validateRequest.js";
import { actor } from "../../shared/core.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as schemas from "./auth.schema.js";
import * as service from "./auth.service.js";
export const getProfile = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER", "CUTTER");
  sendResponse(res, {
    statusCode: 200,
    message: "Profile retrieved successfully",
    data: await service.getProfile(a),
  });
});
export const updateProfile = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER", "CUTTER");
  const b = getValidated(res, schemas.updateProfileBodySchema, "body");
  sendResponse(res, {
    statusCode: 200,
    message: "Profile updated successfully",
    data: await service.updateProfile(a, b),
  });
});
export const login = catchAsync(async (_req, res) => {
  const b = getValidated(res, schemas.loginBodySchema, "body");
  sendResponse(res, {
    statusCode: 200,
    message: "Signed in successfully",
    data: await service.login(b),
  });
});
export const logout = catchAsync(async (req, res) => {
  await actor(req, "ADMIN", "MANAGER", "CUTTER");
  await service.logout(req.headers.authorization!.slice(7));
  sendResponse(res, { statusCode: 204, message: "Operation completed" });
});
export const forgotPassword = catchAsync(async (_req, res) => {
  const b = getValidated(res, schemas.forgotPasswordBodySchema, "body");
  sendResponse(res, {
    statusCode: 200,
    message: "Password recovery request processed",
    data: await service.forgotPassword(b),
  });
});
export const resetPassword = catchAsync(async (_req, res) => {
  const b = getValidated(res, schemas.resetPasswordBodySchema, "body");
  sendResponse(res, {
    statusCode: 200,
    message: "Password reset successfully",
    data: await service.resetPassword(b),
  });
});
export const changePassword = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER", "CUTTER");
  const b = getValidated(res, schemas.changePasswordBodySchema, "body");
  await service.changePassword(a, b);
  sendResponse(res, { statusCode: 204, message: "Operation completed" });
});
