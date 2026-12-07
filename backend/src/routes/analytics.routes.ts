import { Router } from "express";
import { analyticsController } from "../controllers/analytics.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { validateQuery } from "../middlewares/validate.middleware";
import { analyticsQuerySchema } from "../schemas/analytics.schemas";

export const analyticsRoutes = Router();

analyticsRoutes.use(authenticate);

analyticsRoutes.get(
  "/resumo",
  validateQuery(analyticsQuerySchema),
  analyticsController.resumo
);
