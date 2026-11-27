import { z } from "zod";
import { password, phone } from "../../schemas/common.schema.js";
export const createStaffBodySchema = z
  .object({
    userId: z.string().min(3),
    name: z.string().min(1),
    phone,
    password,
    role: z.enum(["MANAGER", "CUTTER"]),
    salonId: z.string().uuid(),
  })
  .strict();
export const updateStaffBodySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    available: z.boolean().optional(),
    phone: phone.optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).some((key) => key !== "password"), {
    message: "Provide at least one field to update",
  });
export const updateStaffParamsSchema = z.object({ id: z.string().uuid() });
export const deactivateStaffParamsSchema = z.object({ id: z.string().uuid() });
export type CreateStaffBodyInput = z.infer<typeof createStaffBodySchema>;
export type UpdateStaffBodyInput = z.infer<typeof updateStaffBodySchema>;
export type UpdateStaffParamsInput = z.infer<typeof updateStaffParamsSchema>;
export type DeactivateStaffParamsInput = z.infer<
  typeof deactivateStaffParamsSchema
>;
