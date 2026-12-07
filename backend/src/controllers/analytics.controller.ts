import type { Request, Response } from "express";
import { analyticsService } from "../services/analytics.service";
import { asyncHandler } from "../utils/async-handler";

export const analyticsController = {
  resumo: asyncHandler(async (_req: Request, res: Response) => {
    const result = await analyticsService.getResumo();
    res.json(result);
  }),
};
