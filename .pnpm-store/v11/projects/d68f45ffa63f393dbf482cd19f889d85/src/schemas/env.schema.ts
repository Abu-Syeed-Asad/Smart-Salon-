import { z } from "zod";

const flag = z.enum(["true", "false"]).transform((v) => v === "true");
export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    DATABASE_URL: z.string().min(1),
    DATABASE_URL_UNPOOLED: z.string().min(1),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    OTP_SECRET: z.string().min(32),
    CORS_ORIGIN: z.string().url().default("http://localhost:3000"),
    PUBLIC_BASE_URL: z.string().url().default("http://localhost:3000"),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    WORKER_ENABLED: flag.default("true"),
    WORKER_INTERVAL_MS: z.coerce.number().int().min(1000).default(15000),
    NO_SHOW_GRACE_MINUTES: z.coerce.number().int().min(1).default(15),
    DASHBOARD_INTERVAL_MS: z.coerce.number().int().min(1000).default(5000),
    SMS_MODE: z.enum(["mock", "http", "twilio"]).default("mock"),
    SMS_API_URL: z.string().default(""),
    SMS_API_KEY: z.string().default(""),
    TWILIO_ACCOUNT_SID: z.string().default(""),
    TWILIO_AUTH_TOKEN: z.string().default(""),
    TWILIO_FROM: z.string().default(""),
    SMS_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  })
  .superRefine((e, ctx) => {
    if (
      e.SMS_MODE === "http" &&
      (!z.string().url().safeParse(e.SMS_API_URL).success || !e.SMS_API_KEY)
    )
      ctx.addIssue({
        code: "custom",
        message: "HTTP SMS requires SMS_API_URL and SMS_API_KEY",
      });
    if (
      e.SMS_MODE === "twilio" &&
      (!e.TWILIO_ACCOUNT_SID || !e.TWILIO_AUTH_TOKEN || !e.TWILIO_FROM)
    )
      ctx.addIssue({
        code: "custom",
        message: "Twilio credentials and sender are required",
      });
    if (
      e.NODE_ENV === "production" &&
      (e.SMS_MODE === "mock" ||
        !e.CORS_ORIGIN.startsWith("https://") ||
        !e.PUBLIC_BASE_URL.startsWith("https://"))
    )
      ctx.addIssue({
        code: "custom",
        message: "Production requires real SMS and HTTPS origins",
      });
  });
