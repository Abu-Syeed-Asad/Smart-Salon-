import { z } from "zod";
export const service = z.object({
  name: z.string().min(1),
  price: z.string().regex(/^\d{1,10}(\.\d{1,2})?$/),
  minutes: z.number().int().positive().max(480),
  active: z.boolean().optional(),
});
export const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const createSalonBodySchema = z
  .object({ name: z.string().min(1) })
  .strict();
export const listCuttersParamsSchema = z.object({ id: z.string().uuid() });
export const listServicesParamsSchema = z.object({ id: z.string().uuid() });
export const createServiceBodySchema = service.strict();
export const createServiceParamsSchema = z.object({ id: z.string().uuid() });
export const updateServiceBodySchema = service
  .partial()
  .strict()
  .refine((value) => Object.keys(value).some((key) => key !== "password"), {
    message: "Provide at least one field to update",
  });
export const updateServiceParamsSchema = z.object({ id: z.string().uuid() });
export const updateSalonBodySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    openingTime: clock.optional(),
    closingTime: clock.optional(),
    closedWeekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
    advanceDays: z.number().int().min(0).max(365).optional(),
    dailyCapacity: z.number().int().min(1).max(200).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).some((key) => key !== "password"), {
    message: "Provide at least one field to update",
  });
export const updateSalonParamsSchema = z.object({ id: z.string().uuid() });
export const archiveServiceParamsSchema = z.object({ id: z.string().uuid() });
export type ServiceInput = z.infer<typeof service>;
export type ClockInput = z.infer<typeof clock>;
export type CreateSalonBodyInput = z.infer<typeof createSalonBodySchema>;
export type ListCuttersParamsInput = z.infer<typeof listCuttersParamsSchema>;
export type ListServicesParamsInput = z.infer<typeof listServicesParamsSchema>;
export type CreateServiceBodyInput = z.infer<typeof createServiceBodySchema>;
export type CreateServiceParamsInput = z.infer<
  typeof createServiceParamsSchema
>;
export type UpdateServiceBodyInput = z.infer<typeof updateServiceBodySchema>;
export type UpdateServiceParamsInput = z.infer<
  typeof updateServiceParamsSchema
>;
export type UpdateSalonBodyInput = z.infer<typeof updateSalonBodySchema>;
export type UpdateSalonParamsInput = z.infer<typeof updateSalonParamsSchema>;
export type ArchiveServiceParamsInput = z.infer<
  typeof archiveServiceParamsSchema
>;
