import type { Response } from "express";

export type SuccessResponse<T> = {
  statusCode: number;
  message: string;
  data?: T;
};

export function sendResponse<T>(
  res: Response,
  response: SuccessResponse<T>,
): void {
  if (response.statusCode === 204) {
    res.status(204).end();
    return;
  }
  res.status(response.statusCode).json({
    success: true,
    statusCode: response.statusCode,
    message: response.message,
    data: response.data ?? null,
  });
}
