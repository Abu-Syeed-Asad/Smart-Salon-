import { z } from "zod";
import { password, phone } from "../../schemas/common.schema.js";
export const updateProfileBodySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    phone: phone.optional(),
    password: z.string().max(128),
  })
  .strict()
  .refine((value) => Object.keys(value).some((key) => key !== "password"), {
    message: "Provide at least one field to update",
  });
export const loginBodySchema = z
  .object({
    userId: z.string(),
    password: z.string().max(128),
  })
  .strict();
export const forgotPasswordBodySchema = z.object({ phone }).strict();
export const resetPasswordBodySchema = z
  .object({
    phone,
    code: z.string().regex(/^\d{6}$/),
    password,
  })
  .strict();
export const changePasswordBodySchema = z
  .object({
    oldPassword: z.string().max(128),
    password,
  })
  .strict();
export type UpdateProfileBodyInput = z.infer<typeof updateProfileBodySchema>;
export type LoginBodyInput = z.infer<typeof loginBodySchema>;
export type ForgotPasswordBodyInput = z.infer<typeof forgotPasswordBodySchema>;
export type ResetPasswordBodyInput = z.infer<typeof resetPasswordBodySchema>;
export type ChangePasswordBodyInput = z.infer<typeof changePasswordBodySchema>;
