import { z } from "zod";
export const updateProductBodySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    lowStockThreshold: z
      .string()
      .regex(/^\d{1,9}(\.\d{1,3})?$/)
      .optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).some((key) => key !== "password"), {
    message: "Provide at least one field to update",
  });
export const updateProductParamsSchema = z.object({ id: z.string().uuid() });
export const listMovementsPageSchema = z.coerce
  .number()
  .int()
  .min(1)
  .default(1);
export const listMovementsParamsSchema = z.object({ id: z.string().uuid() });
export const createProductBodySchema = z
  .object({
    name: z.string().min(1),
    unit: z.string().min(1),
  })
  .strict();
export const recordMovementBodySchema = z
  .object({
    delta: z.string().regex(/^-?\d{1,9}(\.\d{1,3})?$/),
    reason: z.string().min(1),
  })
  .strict();
export const recordMovementParamsSchema = z.object({ id: z.string().uuid() });
export type UpdateProductBodyInput = z.infer<typeof updateProductBodySchema>;
export type UpdateProductParamsInput = z.infer<
  typeof updateProductParamsSchema
>;
export type ListMovementsPageInput = z.infer<typeof listMovementsPageSchema>;
export type ListMovementsParamsInput = z.infer<
  typeof listMovementsParamsSchema
>;
export type CreateProductBodyInput = z.infer<typeof createProductBodySchema>;
export type RecordMovementBodyInput = z.infer<typeof recordMovementBodySchema>;
export type RecordMovementParamsInput = z.infer<
  typeof recordMovementParamsSchema
>;

export const listMovementsQuerySchema = z.object({
  page: listMovementsPageSchema.refine((value) => value <= 10000, {
    message: "Page must be at most 10000",
  }),
});
