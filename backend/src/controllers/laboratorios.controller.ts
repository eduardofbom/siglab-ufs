import type { Request, Response } from "express";
import type { IdParam } from "../schemas/common.schemas";
import type {
  CreateLaboratorioInput,
  ListLaboratoriosQuery,
  UpdateLaboratorioInput,
} from "../schemas/laboratorios.schemas";
import { laboratoriosService } from "../services/laboratorios.service";
import { asyncHandler } from "../utils/async-handler";

export const laboratoriosController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const filters = req.validatedQuery as ListLaboratoriosQuery;
    const result = await laboratoriosService.list(filters);
    res.json(result);
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as IdParam;
    const result = await laboratoriosService.getById(id);
    res.json(result);
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const result = await laboratoriosService.create(
      req.body as CreateLaboratorioInput
    );
    res.status(201).json(result);
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as IdParam;
    const result = await laboratoriosService.update(
      id,
      req.body as UpdateLaboratorioInput
    );
    res.json(result);
  }),
};
