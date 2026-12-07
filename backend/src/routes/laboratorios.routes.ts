import { Router } from "express";
import { laboratoriosController } from "../controllers/laboratorios.controller";
import { authenticate, requireRoles } from "../middlewares/auth.middleware";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middlewares/validate.middleware";
import { idParamSchema } from "../schemas/common.schemas";
import {
  createLaboratorioSchema,
  listLaboratoriosQuerySchema,
  updateLaboratorioSchema,
} from "../schemas/laboratorios.schemas";

export const laboratoriosRoutes = Router();

laboratoriosRoutes.use(authenticate);

laboratoriosRoutes.get(
  "/",
  validateQuery(listLaboratoriosQuerySchema),
  laboratoriosController.list
);

laboratoriosRoutes.get(
  "/:id",
  validateParams(idParamSchema),
  laboratoriosController.getById
);

laboratoriosRoutes.post(
  "/",
  requireRoles("tecnico"),
  validateBody(createLaboratorioSchema),
  laboratoriosController.create
);

laboratoriosRoutes.patch(
  "/:id",
  requireRoles("tecnico"),
  validateParams(idParamSchema),
  validateBody(updateLaboratorioSchema),
  laboratoriosController.update
);
