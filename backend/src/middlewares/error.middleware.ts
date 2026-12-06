import type { ErrorRequestHandler } from "express";
import { DatabaseError } from "pg";
import { mapPgError } from "../utils/pg-errors";

interface HttpErrorLike {
  status?: number;
  statusCode?: number;
  type?: string;
  message?: string;
}

export const errorMiddleware: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  _next,
) => {
  // Erros conhecidos do PostgreSQL.
  if (error instanceof DatabaseError) {
    const mappedError = mapPgError(error);

    if (mappedError) {
      res.status(mappedError.status).json(mappedError.body);
      return;
    }
  }

  const httpError = error as HttpErrorLike;

  // JSON enviado com sintaxe inválida pelo cliente.
  if (httpError?.type === "entity.parse.failed") {
    res.status(400).json({
      error: "O corpo da requisição contém um JSON inválido.",
      code: "VALIDATION_ERROR",
      pgCode: null,
      constraint: null,
      detail: null,
    });
    return;
  }

  // Corpo maior que o limite configurado no express.json().
  if (httpError?.type === "entity.too.large") {
    res.status(413).json({
      error: "O corpo da requisição excede o tamanho permitido.",
      code: "VALIDATION_ERROR",
      pgCode: null,
      constraint: null,
      detail: null,
    });
    return;
  }

  // Origem rejeitada pela política CORS.
  if (httpError?.message === "Origem não permitida pelo CORS") {
    res.status(403).json({
      error: "Origem não permitida.",
      code: "FORBIDDEN",
      pgCode: null,
      constraint: null,
      detail: null,
    });
    return;
  }

  // Erros inesperados.
  console.error("[API Error]", error);

  res.status(500).json({
    error: "Erro interno do servidor.",
    code: "INTERNAL_ERROR",
    pgCode: null,
    constraint: null,
    detail: null,
  });
};
