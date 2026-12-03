import cors from "cors";
import express from "express";

export const app = express();

// TODO (Parte 2): Substituir por configuração dinâmica em src/config/cors.ts
// lendo CORS_ORIGIN + previews *.vercel.app
app.use(cors());
app.use(express.json());

// Endpoint mínimo do esqueleto inicial.
// TODO (Parte 2): Mover para src/routes/health.routes.ts validando SELECT version() no PostgreSQL.
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    database: "pending_part_2_connection",
    timestamp: new Date().toISOString(),
  });
});

// TODO (Parte 2): Montar rotas core:
//   app.use("/api/auth", authRoutes);
//   app.use("/api/laboratorios", laboratoriosRoutes);
//   app.use("/api/usuarios", usuariosRoutes);

// TODO (Parte 3): Montar rotas de negócio/analytics:
//   app.use("/api/reservas", reservasRoutes);
//   app.use("/api/auditoria", auditoriaRoutes);
//   app.use("/api/analytics", analyticsRoutes);
//   app.use("/api/postgres-xray", postgresXrayRoutes);

// TODO (Parte 2): Registrar errorMiddleware global traduzindo SQLSTATE (23P01, 23505, 23514, P0001)
export default app;
