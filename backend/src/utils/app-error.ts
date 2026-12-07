import type { ApiErrorCode, ApiErrorPayload } from "../types/api";

export class AppError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly pgCode: string | null;
  readonly constraint: string | null;
  readonly detail: string | null;

  constructor(options: {
    status: number;
    code: ApiErrorCode;
    message: string;
    pgCode?: string | null;
    constraint?: string | null;
    detail?: string | null;
  }) {
    super(options.message);
    this.name = "AppError";
    this.status = options.status;
    this.code = options.code;
    this.pgCode = options.pgCode ?? null;
    this.constraint = options.constraint ?? null;
    this.detail = options.detail ?? null;
  }

  toPayload(): ApiErrorPayload {
    return {
      error: this.message,
      code: this.code,
      pgCode: this.pgCode,
      constraint: this.constraint,
      detail: this.detail,
    };
  }
}
