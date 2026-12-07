import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import type { ApiErrorPayload } from "../types/api";
import { AppError } from "../utils/app-error";
import { translatePgError } from "../utils/pg-errors";
import { formatZodError } from "./validate.middleware";

export function notFoundMiddleware(req: Request, res: Response): void {
  const payload: ApiErrorPayload = {
    error: `Rota não encontrada: ${req.method} ${req.originalUrl}`,
    code: "NOT_FOUND",
    pgCode: null,
    constraint: null,
    detail: null,
  };
  res.status(404).json(payload);
}

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.status).json(err.toPayload());
    return;
  }

  if (err instanceof ZodError) {
    const payload: ApiErrorPayload = {
      error: formatZodError(err),
      code: "VALIDATION_ERROR",
      pgCode: null,
      constraint: null,
      detail: null,
    };
    res.status(400).json(payload);
    return;
  }

  const translatedPg = translatePgError(err);
  if (translatedPg) {
    res.status(translatedPg.status).json(translatedPg.payload);
    return;
  }

  if (err instanceof SyntaxError && "status" in err && (err as { status?: number }).status === 400) {
    const payload: ApiErrorPayload = {
      error: "JSON inválido no corpo da requisição.",
      code: "VALIDATION_ERROR",
      pgCode: null,
      constraint: null,
      detail: null,
    };
    res.status(400).json(payload);
    return;
  }

  if (err instanceof Error && err.message.startsWith("Origem CORS não permitida")) {
    const payload: ApiErrorPayload = {
      error: "Origem não autorizada pela política de CORS.",
      code: "FORBIDDEN",
      pgCode: null,
      constraint: null,
      detail: null,
    };
    res.status(403).json(payload);
    return;
  }

  const message = err instanceof Error ? err.message : "Erro desconhecido";
  console.error("[SIGLab-UFS API] Erro interno não tratado:", {
    message,
    name: err instanceof Error ? err.name : typeof err,
  });

  const payload: ApiErrorPayload = {
    error: "Erro interno ao processar a requisição.",
    code: "INTERNAL_ERROR",
    pgCode: null,
    constraint: null,
    detail: null,
  };
  res.status(500).json(payload);
}
