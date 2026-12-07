import { Router } from "express";
import { usuariosController } from "../controllers/usuarios.controller";
import { authenticate, requireRoles } from "../middlewares/auth.middleware";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middlewares/validate.middleware";
import { idParamSchema } from "../schemas/common.schemas";
import {
  createUsuarioSchema,
  listUsuariosQuerySchema,
  updateUsuarioSchema,
} from "../schemas/usuarios.schemas";

export const usuariosRoutes = Router();

usuariosRoutes.use(authenticate);

usuariosRoutes.get(
  "/",
  requireRoles("tecnico", "professor"),
  validateQuery(listUsuariosQuerySchema),
  usuariosController.list
);

usuariosRoutes.post(
  "/",
  requireRoles("tecnico"),
  validateBody(createUsuarioSchema),
  usuariosController.create
);

usuariosRoutes.patch(
  "/:id",
  requireRoles("tecnico"),
  validateParams(idParamSchema),
  validateBody(updateUsuarioSchema),
  usuariosController.update
);
