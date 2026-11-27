import { z } from "zod";
export const retryNotificationParamsSchema = z.object({
  id: z.string().uuid(),
});
export type RetryNotificationParamsInput = z.infer<
  typeof retryNotificationParamsSchema
>;
