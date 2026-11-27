export type ErrorSource = { path: string; message: string };

const codes: Record<number, string> = {
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  413: "PAYLOAD_TOO_LARGE",
  415: "UNSUPPORTED_MEDIA_TYPE",
  429: "RATE_LIMITED",
  500: "INTERNAL_ERROR",
  503: "SERVICE_UNAVAILABLE",
};

export class HttpError extends Error {
  readonly code: string;
  constructor(
    public readonly status: number,
    message: string,
    code?: string,
    public readonly errorSources: ErrorSource[] = [],
  ) {
    super(message);
    this.name = "HttpError";
    this.code = code ?? codes[status] ?? "REQUEST_FAILED";
  }
}
