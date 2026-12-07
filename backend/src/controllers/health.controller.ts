import type { Request, Response } from "express";
import { healthService } from "../services/health.service";
import { asyncHandler } from "../utils/async-handler";

export const healthController = {
  check: asyncHandler(async (_req: Request, res: Response) => {
    const result = await healthService.check();
    res.json(result);
  }),
};
