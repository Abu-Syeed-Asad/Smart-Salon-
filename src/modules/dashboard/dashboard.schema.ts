import { z } from "zod";
export const salonIdSchema = z.string().uuid();
export type SalonIdInput = z.infer<typeof salonIdSchema>;

export const getDashboardQuerySchema = z.object({
  salonId: salonIdSchema.optional(),
});
