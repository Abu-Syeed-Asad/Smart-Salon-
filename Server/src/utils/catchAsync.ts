import type { NextFunction, Request, RequestHandler, Response } from "express";

type AsyncHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => unknown | Promise<unknown>;

export function catchAsync(handler: AsyncHandler): RequestHandler {
  return (req, res, next) => {
    // Start inside the promise so synchronous throws and rejections use the same path.
    return Promise.resolve()
      .then(() => handler(req, res, next))
      .catch((error) => {
        next(
          error instanceof Error ? error : new Error("Async handler failed"),
        );
      });
  };
}
