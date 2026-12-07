import type { Request, Response } from "express";
import type { SimularConflitoInput } from "../schemas/postgres-xray.schemas";
import { postgresXrayService } from "../services/postgres-xray.service";
import { asyncHandler } from "../utils/async-handler";

export const postgresXrayController = {
  metadata: asyncHandler(async (_req: Request, res: Response) => {
    const result = await postgresXrayService.getMetadata();
    res.json(result);
  }),

  simularConflito: asyncHandler(async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as SimularConflitoInput;
    const result = await postgresXrayService.simulateConflict(
      req.usuario!.id,
      body.reserva_id
    );
    res.json(result);
  }),

  simularImutabilidadeLog: asyncHandler(async (_req: Request, res: Response) => {
    const result = await postgresXrayService.simulateLogImmutability();
    res.json(result);
  }),

  simularRecorrenciaRollback: asyncHandler(async (req: Request, res: Response) => {
    const result = await postgresXrayService.simulateRecurrenceRollback(
      req.usuario!.id
    );
    res.json(result);
  }),
};
