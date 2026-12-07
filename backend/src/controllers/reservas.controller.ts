import type { Request, Response } from "express";
import type { IdParam } from "../schemas/common.schemas";
import type {
  CancelarReservaInput,
  CreateRecorrenteInput,
  CreateReservaInput,
  DisponibilidadeQuery,
  ListReservasQuery,
  ReagendarReservaInput,
} from "../schemas/reservas.schemas";
import { reservasService } from "../services/reservas.service";
import { asyncHandler } from "../utils/async-handler";

export const reservasController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const filters = req.validatedQuery as ListReservasQuery;
    const result = await reservasService.list(filters);
    res.json(result);
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as IdParam;
    const result = await reservasService.getById(id);
    res.json(result);
  }),

  disponibilidade: asyncHandler(async (req: Request, res: Response) => {
    const query = req.validatedQuery as DisponibilidadeQuery;
    const result = await reservasService.checkAvailability(query);
    res.json(result);
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const result = await reservasService.create(
      req.body as CreateReservaInput,
      req.usuario!
    );
    res.status(201).json(result);
  }),

  createRecorrente: asyncHandler(async (req: Request, res: Response) => {
    const result = await reservasService.createRecorrente(
      req.body as CreateRecorrenteInput,
      req.usuario!
    );
    res.status(201).json(result);
  }),

  approve: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as IdParam;
    const result = await reservasService.approve(id, req.usuario!);
    res.json(result);
  }),

  reschedule: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as IdParam;
    const result = await reservasService.reschedule(
      id,
      req.body as ReagendarReservaInput,
      req.usuario!
    );
    res.json(result);
  }),

  cancel: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.validatedParams as IdParam;
    const result = await reservasService.cancel(
      id,
      req.body as CancelarReservaInput,
      req.usuario!
    );
    res.json(result);
  }),
};
