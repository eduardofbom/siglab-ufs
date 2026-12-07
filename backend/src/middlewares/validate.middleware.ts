import type { NextFunction, Request, Response } from "express";
import { ZodError, type ZodType } from "zod";
import { AppError } from "../utils/app-error";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      validatedQuery?: unknown;
      validatedParams?: unknown;
    }
  }
}

export function formatZodError(error: ZodError): string {
  const first = error.issues[0];
  if (!first) {
    return "Dados de entrada inválidos.";
  }
  const path = first.path.length > 0 ? `${first.path.join(".")}: ` : "";
  return `${path}${first.message}`;
}

export function validateBody<T extends ZodType>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(
        new AppError({
          status: 400,
          code: "VALIDATION_ERROR",
          message: formatZodError(parsed.error),
        })
      );
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery<T extends ZodType>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(
        new AppError({
          status: 400,
          code: "VALIDATION_ERROR",
          message: formatZodError(parsed.error),
        })
      );
      return;
    }
    req.validatedQuery = parsed.data;
    next();
  };
}

export function validateParams<T extends ZodType>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      next(
        new AppError({
          status: 400,
          code: "VALIDATION_ERROR",
          message: formatZodError(parsed.error),
        })
      );
      return;
    }
    req.validatedParams = parsed.data;
    next();
  };
}
