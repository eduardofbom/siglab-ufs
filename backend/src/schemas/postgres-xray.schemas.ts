import { z } from "zod";

export const simularConflitoSchema = z
  .object({
    reserva_id: z.coerce.number().int().positive().optional(),
  })
  .optional()
  .default({});

export type SimularConflitoInput = z.infer<typeof simularConflitoSchema>;
