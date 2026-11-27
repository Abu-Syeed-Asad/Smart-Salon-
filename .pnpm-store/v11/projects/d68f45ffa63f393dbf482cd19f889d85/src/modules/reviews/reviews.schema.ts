import { z } from "zod";
export const createReviewBodySchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).default(""),
  })
  .strict();
export const createReviewParamsSchema = z.object({ id: z.string().uuid() });
export const listReviewsPageSchema = z.coerce.number().int().min(1).default(1);
export const listReviewsParamsSchema = z.object({ id: z.string().uuid() });
export type CreateReviewBodyInput = z.infer<typeof createReviewBodySchema>;
export type CreateReviewParamsInput = z.infer<typeof createReviewParamsSchema>;
export type ListReviewsPageInput = z.infer<typeof listReviewsPageSchema>;
export type ListReviewsParamsInput = z.infer<typeof listReviewsParamsSchema>;

export const listReviewsQuerySchema = z.object({
  page: listReviewsPageSchema.refine((value) => value <= 10000, {
    message: "Page must be at most 10000",
  }),
});
