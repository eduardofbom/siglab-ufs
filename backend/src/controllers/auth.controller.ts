import type { Request, Response } from "express";
import { stripAuthUserId } from "../repositories/usuarios.repository";
import type { LoginInput, RefreshInput } from "../schemas/auth.schemas";
import { authService } from "../services/auth.service";
import { asyncHandler } from "../utils/async-handler";

export const authController = {
  login: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.login(req.body as LoginInput);
    res.json(result);
  }),

  refresh: asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.refresh(req.body as RefreshInput);
    res.json(result);
  }),

  me: asyncHandler(async (req: Request, res: Response) => {
    res.json(stripAuthUserId(req.usuario!));
  }),

  logout: asyncHandler(async (req: Request, res: Response) => {
    await authService.logout(req.accessToken);
    res.status(204).send();
  }),

  demoAccounts: asyncHandler(async (_req: Request, res: Response) => {
    res.json(authService.getDemoAccounts());
  }),
};
