import { Prisma } from "@prisma/client";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError, type ErrorSource } from "../errors/HttpError.js";

type ErrorDetails = {
  statusCode: number;
  code: string;
  message: string;
  errorSources: ErrorSource[];
};
export function normalizeError(error: unknown): ErrorDetails {
  const result = (
    statusCode: number,
    code: string,
    message: string,
    errorSources: ErrorSource[] = [],
  ) => ({ statusCode, code, message, errorSources });
  if (error instanceof ZodError)
    return result(
      400,
      "VALIDATION_ERROR",
      "Validation failed",
      error.issues.map((issue) => ({
        path: issue.path.join(".") || "request",
        message: issue.message,
      })),
    );
  if (error instanceof HttpError)
    return result(
      error.status,
      error.code,
      error.status === 503
        ? "Service temporarily unavailable"
        : error.status >= 500
          ? "Internal server error"
          : error.message,
      error.status >= 500 ? [] : error.errorSources,
    );
  if (error && typeof error === "object" && "type" in error) {
    switch (error.type) {
      case "entity.parse.failed":
        return result(400, "INVALID_JSON", "Invalid JSON body");
      case "entity.too.large":
        return result(
          413,
          "PAYLOAD_TOO_LARGE",
          "Request body exceeds the allowed size",
        );
      case "encoding.unsupported":
      case "charset.unsupported":
        return result(
          415,
          "UNSUPPORTED_MEDIA_TYPE",
          "Unsupported request encoding",
        );
      case "request.aborted":
      case "request.size.invalid":
        return result(400, "INVALID_REQUEST", "Invalid request body");
    }
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2000":
        return result(
          400,
          "VALUE_TOO_LONG",
          "A value exceeds the allowed length",
        );
      case "P2002":
        return result(
          409,
          "DUPLICATE_RESOURCE",
          "A record with these unique values already exists",
        );
      case "P2003":
      case "P2014":
        return result(
          409,
          "RELATED_RESOURCE_CONFLICT",
          "A related record prevents this operation",
        );
      case "P2004":
        return result(
          409,
          "CONSTRAINT_VIOLATION",
          "This operation violates a data constraint",
        );
      case "P2025":
        return result(404, "NOT_FOUND", "Requested record was not found");
      case "P2034":
        return result(
          409,
          "TRANSACTION_CONFLICT",
          "Concurrent update conflict; please retry",
        );
      case "P1000":
      case "P1001":
      case "P1002":
      case "P1008":
      case "P1011":
      case "P1017":
      case "P2024":
      case "P2028":
      case "P2037":
        return result(
          503,
          "DATABASE_UNAVAILABLE",
          "Database temporarily unavailable",
        );
    }
  }
  if (error instanceof Prisma.PrismaClientInitializationError)
    return result(
      503,
      "DATABASE_UNAVAILABLE",
      "Database temporarily unavailable",
    );
  // Unknown Prisma codes, invalid Prisma queries and programming errors are not client conflicts.
  return result(500, "INTERNAL_ERROR", "Internal server error");
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const details = normalizeError(error);
  if (details.statusCode >= 500)
    console.error("Request failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      code: details.code,
    });
  res.status(details.statusCode).json({ success: false, ...details });
};
