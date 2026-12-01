import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { HttpError } from "./errors/HttpError.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { notFound } from "./middlewares/notFound.js";
import { index } from "./index.route.js";
import { openapi } from "./openapi.js";
import { auth } from "./modules/auth/auth.route.js";
import { db, env } from "./shared/core.js";
import { catchAsync } from "./utils/catchAsync.js";
import { sendResponse } from "./utils/sendResponse.js";
export const app = express();
app.set("trust proxy", env.TRUST_PROXY);
app.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json({ limit: "64kb" }));
const rateLimitHandler: import("express").RequestHandler = (_req, _res, next) =>
  next(new HttpError(429, "Too many requests; please try again later"));
app.use(rateLimit({ windowMs: 60000, limit: 120, handler: rateLimitHandler }));
app.get("/api-docs/openapi.json", (_req, res) => res.json(openapi));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.get(
  "/health/live",
  catchAsync((_req, res) => {
    sendResponse(res, {
      statusCode: 200,
      message: "Server is live",
      data: { ok: true },
    });
  }),
);
app.get(
  "/health/ready",
  catchAsync(async (_req, res) => {
    await db.$queryRaw`SELECT 1`;
    sendResponse(res, {
      statusCode: 200,
      message: "Server is ready",
      data: { ok: true },
    });
  }),
);
app.use(
  "/api/v1/auth",
  rateLimit({ windowMs: 60000, limit: 10, handler: rateLimitHandler }),
  auth,
);
app.use(index);

app.use(notFound);
app.use(errorHandler);
