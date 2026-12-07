import { Router } from "express";
import { auditoriaController } from "../controllers/auditoria.controller";
import { reservasController } from "../controllers/reservas.controller";
import { authenticate, requireRoles } from "../middlewares/auth.middleware";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middlewares/validate.middleware";
import { idParamSchema } from "../schemas/common.schemas";
import {
  cancelarReservaSchema,
  createRecorrenteSchema,
  createReservaSchema,
  disponibilidadeQuerySchema,
  listReservasQuerySchema,
  reagendarReservaSchema,
} from "../schemas/reservas.schemas";

export const reservasRoutes = Router();

reservasRoutes.use(authenticate);

reservasRoutes.get(
  "/",
  validateQuery(listReservasQuerySchema),
  reservasController.list
);

reservasRoutes.get(
  "/disponibilidade",
  validateQuery(disponibilidadeQuerySchema),
  reservasController.disponibilidade
);

reservasRoutes.post(
  "/",
  validateBody(createReservaSchema),
  reservasController.create
);

reservasRoutes.post(
  "/recorrentes",
  validateBody(createRecorrenteSchema),
  reservasController.createRecorrente
);

reservasRoutes.get(
  "/:id",
  validateParams(idParamSchema),
  reservasController.getById
);

reservasRoutes.get(
  "/:id/auditoria",
  validateParams(idParamSchema),
  auditoriaController.listByReserva
);

reservasRoutes.patch(
  "/:id/aprovar",
  requireRoles("tecnico", "professor"),
  validateParams(idParamSchema),
  reservasController.approve
);

reservasRoutes.patch(
  "/:id/reagendar",
  validateParams(idParamSchema),
  validateBody(reagendarReservaSchema),
  reservasController.reschedule
);

reservasRoutes.patch(
  "/:id/cancelar",
  validateParams(idParamSchema),
  validateBody(cancelarReservaSchema),
  reservasController.cancel
);
