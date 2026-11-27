import { z } from "zod";
import { today } from "../shared/date.js";

export const phone = z
  .string()
  .trim()
  .transform((v) =>
    v.replace(/[\s-]/g, "").replace(/^01/, "+8801").replace(/^8801/, "+8801"),
  )
  .pipe(
    z
      .string()
      .regex(/^\+8801[3-9]\d{8}$/, "Enter a valid Bangladesh mobile number"),
  );
export const password = z.string().min(12).max(128);
export const uuidSchema = z.string().uuid("Enter a valid UUID");
export const calendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(s + "T00:00:00Z");
    return Number.isFinite(+d) && d.toISOString().slice(0, 10) === s;
  }, "Invalid calendar date");
export const dateInput = calendarDateSchema.refine(
  (s) => s >= today(),
  "Service date cannot be in the past",
);
