import { z } from "zod";
import { createPaginationFields, isoDateTimeSchema } from "./common.schemas";

export const tipoEventoLogSchema = z.enum([
  "criacao",
  "mudanca_status",
  "reagendamento",
  "cancelamento",
]);

export const listAuditoriaQuerySchema = z
  .object({
    reserva_id: z.coerce.number().int().positive().optional(),
    laboratorio_id: z.coerce.number().int().positive().optional(),
    alterado_por: z.coerce.number().int().positive().optional(),
    acao: tipoEventoLogSchema.optional(),
    de: isoDateTimeSchema.optional(),
    ate: isoDateTimeSchema.optional(),
    ...createPaginationFields(20, 200),
  })
  .superRefine((data, ctx) => {
    if (data.de && data.ate && Date.parse(data.de) >= Date.parse(data.ate)) {
      ctx.addIssue({
        code: "custom",
        path: ["ate"],
        message: "O parâmetro 'ate' deve ser posterior a 'de'.",
      });
    }
  });

export type ListAuditoriaQuery = z.infer<typeof listAuditoriaQuerySchema>;
