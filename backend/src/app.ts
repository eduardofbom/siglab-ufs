import express from "express";
import { corsMiddleware } from "./config/cors";
import { errorMiddleware } from "./middlewares/error.middleware";
import authRoutes from "./routes/auth.routes";
import healthRoutes from "./routes/health.routes";
import laboratoriosRoutes from "./routes/laboratorios.routes";
import usuariosRoutes from "./routes/usuarios.routes";

export const app = express();

app.use(corsMiddleware);
app.use(express.json({ limit: "1mb" }));

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/laboratorios", laboratoriosRoutes);
app.use("/api/usuarios", usuariosRoutes);

// As rotas da Parte 3 serão registradas quando forem implementadas.

// Resposta JSON padronizada para caminhos inexistentes.
app.use((_req, res) => {
  res.status(404).json({
    error: "Rota não encontrada.",
    code: "NOT_FOUND",
    pgCode: null,
    constraint: null,
    detail: null,
  });
});

// O middleware de erros deve ser sempre o último middleware.
app.use(errorMiddleware);

export default app;
