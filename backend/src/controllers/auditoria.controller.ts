import type { Request, Response } from "express";
import type { ListAuditoriaQuery } from "../schemas/auditoria.schemas";
import type { IdParam } from "../schemas/common.schemas";
import { auditoriaService } from "../services/auditoria.service";
import { asyncHandler } from "../utils/async-handler";

export const auditoriaController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const filters = req.validatedQuery as ListAuditoriaQuery;
    const result = await auditoriaService.list(filters);
    res.json(result);
  }),

  listByReserva: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as IdParam;
    const result = await auditoriaService.listByReservaId(id);
    res.json(result);
  }),
};
