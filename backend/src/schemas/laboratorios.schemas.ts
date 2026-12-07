import { z } from "zod";
import { createPaginationFields, optionalBooleanQuerySchema } from "./common.schemas";

export const tipoLaboratorioSchema = z.enum(["informatica", "hardware"]);

export const listLaboratoriosQuerySchema = z.object({
  ativo: optionalBooleanQuerySchema,
  tipo: tipoLaboratorioSchema.optional(),
  ...createPaginationFields(20, 200),
});

export type ListLaboratoriosQuery = z.infer<typeof listLaboratoriosQuerySchema>;

export const createLaboratorioSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "O nome do laboratório deve ter pelo menos 2 caracteres.")
    .max(50, "O nome do laboratório deve ter no máximo 50 caracteres."),
  capacidade: z.coerce
    .number()
    .int("A capacidade deve ser um número inteiro.")
    .min(1, "A capacidade deve ser maior que zero.")
    .max(200, "A capacidade máxima permitida é de 200 lugares."),
  tipo: tipoLaboratorioSchema,
  ativo: z.boolean().optional().default(true),
});

export type CreateLaboratorioInput = z.infer<typeof createLaboratorioSchema>;

export const updateLaboratorioSchema = z
  .object({
    nome: z
      .string()
      .trim()
      .min(2, "O nome do laboratório deve ter pelo menos 2 caracteres.")
      .max(50, "O nome do laboratório deve ter no máximo 50 caracteres.")
      .optional(),
    capacidade: z.coerce
      .number()
      .int("A capacidade deve ser um número inteiro.")
      .min(1, "A capacidade deve ser maior que zero.")
      .max(200, "A capacidade máxima permitida é de 200 lugares.")
      .optional(),
    tipo: tipoLaboratorioSchema.optional(),
    ativo: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualização do laboratório.",
  });

export type UpdateLaboratorioInput = z.infer<typeof updateLaboratorioSchema>;
