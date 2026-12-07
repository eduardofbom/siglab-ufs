import type { Request, Response } from "express";
import type { IdParam } from "../schemas/common.schemas";
import type {
  CreateUsuarioInput,
  ListUsuariosQuery,
  UpdateUsuarioInput,
} from "../schemas/usuarios.schemas";
import { usuariosService } from "../services/usuarios.service";
import { asyncHandler } from "../utils/async-handler";

export const usuariosController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const filters = req.validatedQuery as ListUsuariosQuery;
    const result = await usuariosService.list(filters);
    res.json(result);
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const result = await usuariosService.create(req.body as CreateUsuarioInput);
    res.status(201).json(result);
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as IdParam;
    const result = await usuariosService.update(
      id,
      req.body as UpdateUsuarioInput,
      req.usuario!.id
    );
    res.json(result);
  }),
};
