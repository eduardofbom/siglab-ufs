import { Router } from "express";
import { postgresXrayController } from "../controllers/postgres-xray.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { simularConflitoSchema } from "../schemas/postgres-xray.schemas";

export const postgresXrayRoutes = Router();

postgresXrayRoutes.use(authenticate);

postgresXrayRoutes.get("/metadata", postgresXrayController.metadata);

postgresXrayRoutes.post(
  "/simular-conflito",
  validateBody(simularConflitoSchema),
  postgresXrayController.simularConflito
);

postgresXrayRoutes.post(
  "/simular-imutabilidade-log",
  postgresXrayController.simularImutabilidadeLog
);

postgresXrayRoutes.post(
  "/simular-recorrencia-rollback",
  postgresXrayController.simularRecorrenciaRollback
);
