import cors from "cors";
import express from "express";
import { createCorsOptions } from "./config/cors";
import { errorMiddleware, notFoundMiddleware } from "./middlewares/error.middleware";
import { analyticsRoutes } from "./routes/analytics.routes";
import { auditoriaRoutes } from "./routes/auditoria.routes";
import { authRoutes } from "./routes/auth.routes";
import { healthRoutes } from "./routes/health.routes";
import { laboratoriosRoutes } from "./routes/laboratorios.routes";
import { postgresXrayRoutes } from "./routes/postgres-xray.routes";
import { reservasRoutes } from "./routes/reservas.routes";
import { usuariosRoutes } from "./routes/usuarios.routes";

export const app = express();

app.disable("x-powered-by");
app.use(cors(createCorsOptions()));
app.use(express.json({ limit: "1mb" }));

// Rotas Parte 2 (Core, Auth, Laboratórios e Usuários)
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/laboratorios", laboratoriosRoutes);
app.use("/api/usuarios", usuariosRoutes);

// Rotas Parte 3 (Reservas, Auditoria, Analytics e Raio-X PostgreSQL)
app.use("/api/reservas", reservasRoutes);
app.use("/api/auditoria", auditoriaRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/postgres-xray", postgresXrayRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
