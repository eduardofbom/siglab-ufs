import { z } from "zod";
import { createPaginationFields, optionalBooleanQuerySchema } from "./common.schemas";

export const perfilUsuarioSchema = z.enum(["professor", "tecnico", "monitor"]);

export const listUsuariosQuerySchema = z.object({
  perfil: perfilUsuarioSchema.optional(),
  ativo: optionalBooleanQuerySchema,
  busca: z.string().trim().max(120).optional(),
  ...createPaginationFields(20, 200),
});

export type ListUsuariosQuery = z.infer<typeof listUsuariosQuerySchema>;

export const createUsuarioSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "O nome do usuário deve ter pelo menos 2 caracteres.")
    .max(100, "O nome do usuário deve ter no máximo 100 caracteres."),
  matricula: z
    .string()
    .trim()
    .min(3, "A matrícula deve ter pelo menos 3 caracteres.")
    .max(20, "A matrícula deve ter no máximo 20 caracteres."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Informe um e-mail institucional válido.")
    .max(120, "O e-mail deve ter no máximo 120 caracteres."),
  perfil: perfilUsuarioSchema,
  senhaInicial: z
    .string()
    .min(8, "A senha inicial deve ter pelo menos 8 caracteres.")
    .max(72, "A senha inicial deve ter no máximo 72 caracteres."),
});

export type CreateUsuarioInput = z.infer<typeof createUsuarioSchema>;

export const updateUsuarioSchema = z
  .object({
    nome: z
      .string()
      .trim()
      .min(2, "O nome do usuário deve ter pelo menos 2 caracteres.")
      .max(100, "O nome do usuário deve ter no máximo 100 caracteres.")
      .optional(),
    matricula: z
      .string()
      .trim()
      .min(3, "A matrícula deve ter pelo menos 3 caracteres.")
      .max(20, "A matrícula deve ter no máximo 20 caracteres.")
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Informe um e-mail institucional válido.")
      .max(120, "O e-mail deve ter no máximo 120 caracteres.")
      .optional(),
    perfil: perfilUsuarioSchema.optional(),
    ativo: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualização do usuário.",
  });

export type UpdateUsuarioInput = z.infer<typeof updateUsuarioSchema>;
