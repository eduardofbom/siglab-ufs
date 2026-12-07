import { Router } from "express";
import { auditoriaController } from "../controllers/auditoria.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { validateQuery } from "../middlewares/validate.middleware";
import { listAuditoriaQuerySchema } from "../schemas/auditoria.schemas";

export const auditoriaRoutes = Router();

auditoriaRoutes.use(authenticate);

auditoriaRoutes.get(
  "/",
  validateQuery(listAuditoriaQuerySchema),
  auditoriaController.list
);
