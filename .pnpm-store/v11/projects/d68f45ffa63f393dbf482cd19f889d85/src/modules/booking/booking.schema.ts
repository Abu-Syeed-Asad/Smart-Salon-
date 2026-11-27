import { z } from "zod";
import { dateInput, phone } from "../../schemas/common.schema.js";
import { today } from "../../shared/date.js";
const serviceIdsSchema = z
  .array(z.string().uuid())
  .min(1)
  .max(30)
  .refine((a) => new Set(a).size === a.length, "Duplicate service");
const bookingBodySchema = z
  .object({
    name: z.string().min(1).max(100),
    phone,
    date: dateInput,
    cutterId: z.string().uuid(),
    tickets: z
      .array(
        z.object({
          personName: z.string().min(1).max(100),
          serviceIds: serviceIdsSchema,
        }),
      )
      .min(1)
      .max(3),
  })
  .strict();
export const checkInParamsSchema = z.object({ id: z.string().uuid() });
export const callTicketParamsSchema = z.object({ id: z.string().uuid() });
export const completeTicketServiceParamsSchema = z.object({
  id: z.string().uuid(),
  serviceId: z.string().uuid(),
});
export const getCutterQueueDateSchema = dateInput;
export const getCutterQueueParamsSchema = z.object({ id: z.string().uuid() });
export const createBookingBodySchema = bookingBodySchema.strict();
export const createManualBookingBodySchema = bookingBodySchema.strict();
export const getBookingParamsSchema = z.object({ id: z.string().uuid() });
export const updateTicketServicesBodySchema = z
  .object({
    serviceIds: serviceIdsSchema,
  })
  .strict()
  .refine((value) => Object.keys(value).some((key) => key !== "password"), {
    message: "Provide at least one field to update",
  });
export const updateTicketServicesParamsSchema = z.object({
  id: z.string().uuid(),
});
export const cancelTicketParamsSchema = z.object({ id: z.string().uuid() });
export const getStaffQueueDateSchema = dateInput;
export const startTicketParamsSchema = z.object({ id: z.string().uuid() });
export const completeTicketParamsSchema = z.object({ id: z.string().uuid() });
export const proposeTransferBodySchema = z
  .object({
    toCutterId: z.string().uuid(),
    reason: z.string().min(1),
  })
  .strict();
export const proposeTransferParamsSchema = z.object({ id: z.string().uuid() });
export const consentToTransferBodySchema = z
  .object({ accept: z.boolean() })
  .strict();
export const consentToTransferParamsSchema = z.object({
  id: z.string().uuid(),
});
export const executeTransferParamsSchema = z.object({ id: z.string().uuid() });
export type CheckInParamsInput = z.infer<typeof checkInParamsSchema>;
export type CallTicketParamsInput = z.infer<typeof callTicketParamsSchema>;
export type CompleteTicketServiceParamsInput = z.infer<
  typeof completeTicketServiceParamsSchema
>;
export type GetCutterQueueDateInput = z.infer<typeof getCutterQueueDateSchema>;
export type GetCutterQueueParamsInput = z.infer<
  typeof getCutterQueueParamsSchema
>;
export type CreateBookingBodyInput = z.infer<typeof createBookingBodySchema>;
export type CreateManualBookingBodyInput = z.infer<
  typeof createManualBookingBodySchema
>;
export type GetBookingParamsInput = z.infer<typeof getBookingParamsSchema>;
export type UpdateTicketServicesBodyInput = z.infer<
  typeof updateTicketServicesBodySchema
>;
export type UpdateTicketServicesParamsInput = z.infer<
  typeof updateTicketServicesParamsSchema
>;
export type CancelTicketParamsInput = z.infer<typeof cancelTicketParamsSchema>;
export type GetStaffQueueDateInput = z.infer<typeof getStaffQueueDateSchema>;
export type StartTicketParamsInput = z.infer<typeof startTicketParamsSchema>;
export type CompleteTicketParamsInput = z.infer<
  typeof completeTicketParamsSchema
>;
export type ProposeTransferBodyInput = z.infer<
  typeof proposeTransferBodySchema
>;
export type ProposeTransferParamsInput = z.infer<
  typeof proposeTransferParamsSchema
>;
export type ConsentToTransferBodyInput = z.infer<
  typeof consentToTransferBodySchema
>;
export type ConsentToTransferParamsInput = z.infer<
  typeof consentToTransferParamsSchema
>;
export type ExecuteTransferParamsInput = z.infer<
  typeof executeTransferParamsSchema
>;

export const getCutterQueueQuerySchema = z.object({
  date: getCutterQueueDateSchema.default(today),
});

export const getStaffQueueQuerySchema = z.object({
  date: getStaffQueueDateSchema.default(today),
});
