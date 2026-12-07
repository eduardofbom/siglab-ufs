import { z } from "zod";
import { isValidIsoDateTime } from "../utils/datetime";

export const idParamSchema = z.object({
  id: z.coerce
    .number()
    .int("O identificador deve ser um número inteiro.")
    .positive("O identificador deve ser maior que zero."),
});

export type IdParam = z.infer<typeof idParamSchema>;

export const optionalBooleanQuerySchema = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .optional()
  .transform((value) => {
    if (value === undefined) return undefined;
    if (typeof value === "boolean") return value;
    return value === "true";
  });

export const isoDateTimeSchema = z
  .string()
  .trim()
  .refine(isValidIsoDateTime, {
    message:
      "Data/hora deve estar em formato ISO-8601 com fuso horário (ex.: 2026-12-07T08:00:00-03:00).",
  });

export function createPaginationFields(defaultPageSize = 20, maxPageSize = 200) {
  return {
    page: z.coerce
      .number()
      .int("page deve ser um número inteiro.")
      .min(1, "page deve ser maior ou igual a 1.")
      .default(1),
    pageSize: z.coerce
      .number()
      .int("pageSize deve ser um número inteiro.")
      .min(1, "pageSize deve ser maior ou igual a 1.")
      .max(maxPageSize, `pageSize não pode exceder ${maxPageSize}.`)
      .default(defaultPageSize),
  };
}
