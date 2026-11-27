import type { RequestHandler, Response } from "express";
import { z } from "zod";
import { catchAsync } from "../utils/catchAsync.js";

type Source = "body" | "params" | "query";
type RequestSchemas = Partial<Record<Source, z.ZodTypeAny>>;
type Validated = Partial<
  Record<Source, { schema: z.ZodTypeAny; data: unknown }>
>;
const parsedRequests = new WeakMap<Response, Validated>();

export function validateRequest(schemas: RequestSchemas): RequestHandler {
  return catchAsync(async (req, res, next) => {
    const validated: Validated = {};
    const issues: z.ZodIssue[] = [];
    for (const source of ["params", "query", "body"] as const) {
      const schema = schemas[source];
      if (!schema) continue;
      const result = await schema.safeParseAsync(req[source]);
      if (result.success) validated[source] = { schema, data: result.data };
      else
        issues.push(
          ...result.error.issues.map((issue) => ({
            ...issue,
            path: [source, ...issue.path],
          })),
        );
    }
    if (issues.length) throw new z.ZodError(issues);
    parsedRequests.set(res, validated);
    next();
  });
}

export function getValidated<T extends z.ZodTypeAny>(
  res: Response,
  schema: T,
  source: Source,
): z.output<T> {
  const entry = parsedRequests.get(res)?.[source];
  if (!entry || entry.schema !== schema)
    throw new Error(
      "Controller validation middleware is missing or mismatched",
    );
  return entry.data as z.output<T>;
}
