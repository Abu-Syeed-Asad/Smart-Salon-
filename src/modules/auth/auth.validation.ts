import { validateRequest } from "../../middlewares/validateRequest.js";
import * as schemas from "./auth.schema.js";
export const updateProfileValidation = validateRequest({
  body: schemas.updateProfileBodySchema,
});
export const loginValidation = validateRequest({
  body: schemas.loginBodySchema,
});
export const forgotPasswordValidation = validateRequest({
  body: schemas.forgotPasswordBodySchema,
});
export const resetPasswordValidation = validateRequest({
  body: schemas.resetPasswordBodySchema,
});
export const changePasswordValidation = validateRequest({
  body: schemas.changePasswordBodySchema,
});
