import { z } from "zod";
import { validateReservationPeriod } from "../utils/datetime";
import {
  isoDateTimeSchema,
  optionalBooleanQuerySchema,
} from "./common.schemas";

export const statusReservaSchema = z.enum(["pendente", "confirmada", "cancelada"]);

export const listReservasQuerySchema = z
  .object({
    laboratorio_id: z.coerce.number().int().positive().optional(),
    usuario_id: z.coerce.number().int().positive().optional(),
    status: statusReservaSchema.optional(),
    de: isoDateTimeSchema.optional(),
    ate: isoDateTimeSchema.optional(),
    incluir_canceladas: optionalBooleanQuerySchema.transform((v) => v ?? true),
    grupo_recorrencia_id: z
      .string()
      .uuid("grupo_recorrencia_id deve ser um UUID válido.")
      .optional(),
    busca: z.string().trim().max(200).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(500).default(20),
  })
  .superRefine((data, ctx) => {
    const hasWindow = Boolean(data.de || data.ate);
    const maxAllowed = hasWindow ? 500 : 200;
    if (data.pageSize > maxAllowed) {
      ctx.addIssue({
        code: "custom",
        path: ["pageSize"],
        message: `pageSize não pode exceder ${maxAllowed} sem filtros de janela (de/ate).`,
      });
    }
    if (data.de && data.ate && Date.parse(data.de) >= Date.parse(data.ate)) {
      ctx.addIssue({
        code: "custom",
        path: ["ate"],
        message: "O parâmetro 'ate' deve ser posterior a 'de'.",
      });
    }
  });

export type ListReservasQuery = z.infer<typeof listReservasQuerySchema>;

export const disponibilidadeQuerySchema = z
  .object({
    inicio: isoDateTimeSchema,
    fim: isoDateTimeSchema,
  })
  .superRefine((data, ctx) => {
    if (Date.parse(data.inicio) >= Date.parse(data.fim)) {
      ctx.addIssue({
        code: "custom",
        path: ["fim"],
        message: "O horário de fim deve ser posterior ao início.",
      });
    }
  });

export type DisponibilidadeQuery = z.infer<typeof disponibilidadeQuerySchema>;

const baseReservaBodySchema = z.object({
  laboratorio_id: z.coerce
    .number()
    .int("laboratorio_id deve ser um número inteiro.")
    .positive("Selecione um laboratório válido."),
  usuario_id: z.coerce
    .number()
    .int("usuario_id deve ser um número inteiro.")
    .positive("usuario_id deve ser positivo.")
    .optional(),
  inicio: isoDateTimeSchema,
  fim: isoDateTimeSchema,
  finalidade: z
    .string()
    .trim()
    .min(3, "A finalidade deve ter pelo menos 3 caracteres.")
    .max(200, "A finalidade deve ter no máximo 200 caracteres."),
});

export const createReservaSchema = baseReservaBodySchema.superRefine(
  (data, ctx) => {
    const check = validateReservationPeriod(data.inicio, data.fim, {
      requireFuture: true,
    });
    if (!check.valid) {
      ctx.addIssue({
        code: "custom",
        path: ["inicio"],
        message: check.message ?? "Período de reserva inválido.",
      });
    }
  }
);

export type CreateReservaInput = z.infer<typeof createReservaSchema>;

export const createRecorrenteSchema = baseReservaBodySchema
  .extend({
    semanas: z.coerce
      .number()
      .int("A quantidade de semanas deve ser um número inteiro.")
      .min(2, "A recorrência semanal exige no mínimo 2 semanas.")
      .max(16, "A recorrência semanal permite no máximo 16 semanas."),
  })
  .superRefine((data, ctx) => {
    const check = validateReservationPeriod(data.inicio, data.fim, {
      requireFuture: true,
    });
    if (!check.valid) {
      ctx.addIssue({
        code: "custom",
        path: ["inicio"],
        message: check.message ?? "Período de reserva inválido.",
      });
    }
  });

export type CreateRecorrenteInput = z.infer<typeof createRecorrenteSchema>;

export const reagendarReservaSchema = z
  .object({
    laboratorio_id: z.coerce
      .number()
      .int("laboratorio_id deve ser um número inteiro.")
      .positive("Selecione um laboratório válido."),
    inicio: isoDateTimeSchema,
    fim: isoDateTimeSchema,
    motivo: z
      .string()
      .trim()
      .max(300, "O motivo do reagendamento deve ter no máximo 300 caracteres.")
      .optional(),
  })
  .superRefine((data, ctx) => {
    const check = validateReservationPeriod(data.inicio, data.fim, {
      requireFuture: true,
    });
    if (!check.valid) {
      ctx.addIssue({
        code: "custom",
        path: ["inicio"],
        message: check.message ?? "Novo período inválido para reagendamento.",
      });
    }
  });

export type ReagendarReservaInput = z.infer<typeof reagendarReservaSchema>;

export const cancelarReservaSchema = z.object({
  motivo: z
    .string()
    .trim()
    .min(3, "Informe um motivo de cancelamento com pelo menos 3 caracteres.")
    .max(500, "O motivo de cancelamento deve ter no máximo 500 caracteres."),
  cancelar_serie: z.boolean().optional().default(false),
});

export type CancelarReservaInput = z.infer<typeof cancelarReservaSchema>;
