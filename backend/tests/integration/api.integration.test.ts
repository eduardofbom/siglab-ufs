import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../../src/app";
import { closePool, query } from "../../src/config/db";

const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "Siglab@2026";
const RUN_LIVE_WRITE_TESTS = process.env.RUN_LIVE_WRITE_TESTS === "true";

function getFarFutureMonday(weeksAhead: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + weeksAhead * 7);
  const day = date.getUTCDay();
  const diffToMonday = day === 1 ? 0 : day === 0 ? 1 : 8 - day;
  date.setUTCDate(date.getUTCDate() + diffToMonday);
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

describe("SIGLab-UFS API — Testes de Integração (Supabase Real — Zero Poluição)", () => {
  let tecnicoToken = "";
  let tecnicoRefreshToken = "";
  let professorToken = "";
  let monitorToken = "";
  let createdLabId: number | null = null;
  let activeLabId = 1;

  beforeAll(async () => {
    const [tecRes, profRes, monRes] = await Promise.all([
      request(app)
        .post("/api/auth/login")
        .send({ email: "tecnico@siglab.ufs.br", password: DEMO_PASSWORD }),
      request(app)
        .post("/api/auth/login")
        .send({ email: "professor@siglab.ufs.br", password: DEMO_PASSWORD }),
      request(app)
        .post("/api/auth/login")
        .send({ email: "monitor@siglab.ufs.br", password: DEMO_PASSWORD }),
    ]);

    expect(tecRes.status).toBe(200);
    expect(profRes.status).toBe(200);
    expect(monRes.status).toBe(200);

    tecnicoToken = tecRes.body.accessToken as string;
    tecnicoRefreshToken = tecRes.body.refreshToken as string;
    professorToken = profRes.body.accessToken as string;
    monitorToken = monRes.body.accessToken as string;
  });

  afterAll(async () => {
    if (createdLabId !== null) {
      await query("DELETE FROM public.laboratorios WHERE id = $1", [createdLabId]);
    }
    await closePool();
  });

  it("GET /api/health verifica conexão real com PostgreSQL", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.database).toBe("connected");
    expect(String(res.body.postgresVersion)).toContain("PostgreSQL");
  });

  it("Auth: demo-accounts, /me, refresh concorrente seguro (sem vazamento) e bloqueio de credenciais inválidas", async () => {
    const demo = await request(app).get("/api/auth/demo-accounts");
    expect(demo.status).toBe(200);
    expect(demo.body.accounts).toHaveLength(3);

    const invalid = await request(app)
      .post("/api/auth/login")
      .send({ email: "tecnico@siglab.ufs.br", password: "senha-errada" });
    expect(invalid.status).toBe(401);
    expect(invalid.body.code).toBe("UNAUTHORIZED");

    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${tecnicoToken}`);
    expect(me.status).toBe(200);
    expect(me.body.perfil).toBe("tecnico");

    // Teste de concorrência real no /auth/refresh (Achado #1)
    const [refreshed, forged] = await Promise.all([
      request(app)
        .post("/api/auth/refresh")
        .send({ refreshToken: tecnicoRefreshToken }),
      request(app)
        .post("/api/auth/refresh")
        .send({ refreshToken: "token-invalido-concorrente" }),
    ]);

    expect(refreshed.status).toBe(200);
    expect(typeof refreshed.body.accessToken).toBe("string");
    expect(forged.status).toBe(401);
    tecnicoToken = refreshed.body.accessToken as string;
  });

  it("Laboratórios: paginação, 404, RBAC, validação Zod e duplicidade 23505 (com limpeza)", async () => {
    const list = await request(app)
      .get("/api/laboratorios?page=1&pageSize=10")
      .set("Authorization", `Bearer ${monitorToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(4);
    expect(list.body.pagination.page).toBe(1);
    activeLabId = list.body.data.find((l: { ativo: boolean }) => l.ativo)?.id ?? 1;

    const notFound = await request(app)
      .get("/api/laboratorios/999999")
      .set("Authorization", `Bearer ${tecnicoToken}`);
    expect(notFound.status).toBe(404);

    const forbidden = await request(app)
      .post("/api/laboratorios")
      .set("Authorization", `Bearer ${monitorToken}`)
      .send({ nome: "Lab Proibido", capacidade: 20, tipo: "informatica" });
    expect(forbidden.status).toBe(403);

    const badCap = await request(app)
      .post("/api/laboratorios")
      .set("Authorization", `Bearer ${tecnicoToken}`)
      .send({ nome: "Lab Zero", capacidade: 0, tipo: "informatica" });
    expect(badCap.status).toBe(400);
    expect(badCap.body.code).toBe("VALIDATION_ERROR");

    const uniqueName = `T-${Date.now().toString().slice(-6)}`;
    const created = await request(app)
      .post("/api/laboratorios")
      .set("Authorization", `Bearer ${tecnicoToken}`)
      .send({ nome: uniqueName, capacidade: 18, tipo: "hardware", ativo: true });
    expect(created.status).toBe(201);
    createdLabId = created.body.id as number;

    const duplicate = await request(app)
      .post("/api/laboratorios")
      .set("Authorization", `Bearer ${tecnicoToken}`)
      .send({ nome: uniqueName, capacidade: 18, tipo: "hardware" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("DUPLICATE_RESOURCE");
    expect(duplicate.body.pgCode).toBe("23505");

    const patched = await request(app)
      .patch(`/api/laboratorios/${createdLabId}`)
      .set("Authorization", `Bearer ${tecnicoToken}`)
      .send({ capacidade: 22, ativo: false });
    expect(patched.status).toBe(200);
    expect(patched.body.capacidade).toBe(22);
    expect(patched.body.ativo).toBe(false);
  });

  it("Usuários: listagem paginada para técnico/professor e bloqueio 403 para monitor", async () => {
    const list = await request(app)
      .get("/api/usuarios?page=1&pageSize=10&busca=siglab")
      .set("Authorization", `Bearer ${tecnicoToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(3);

    const monitorBlocked = await request(app)
      .get("/api/usuarios?page=1&pageSize=10")
      .set("Authorization", `Bearer ${monitorToken}`);
    expect(monitorBlocked.status).toBe(403);
    expect(monitorBlocked.body.code).toBe("FORBIDDEN");

    const profCreateBlocked = await request(app)
      .post("/api/usuarios")
      .set("Authorization", `Bearer ${professorToken}`)
      .send({
        nome: "Sem Permissão",
        matricula: "MAT99999",
        email: "sem.permissao@siglab.ufs.br",
        perfil: "monitor",
        senhaInicial: "Siglab@2026",
      });
    expect(profCreateBlocked.status).toBe(403);
  });

  it("Analytics, Auditoria Global, Disponibilidade e 3 Simuladores do Raio-X PostgreSQL (ROLLBACK)", async () => {
    const monday = getFarFutureMonday(24);
    const disp = await request(app)
      .get("/api/reservas/disponibilidade")
      .query({
        inicio: `${monday}T10:00:00-03:00`,
        fim: `${monday}T12:00:00-03:00`,
      })
      .set("Authorization", `Bearer ${professorToken}`);
    expect(disp.status).toBe(200);
    expect(disp.body.laboratorios.length).toBeGreaterThanOrEqual(4);

    // Data com rollover inválido (2027-02-31) deve retornar 400 VALIDATION_ERROR (nunca 500)
    const badDate = await request(app)
      .post("/api/reservas")
      .set("Authorization", `Bearer ${professorToken}`)
      .send({
        laboratorio_id: activeLabId,
        inicio: "2027-02-31T10:00:00-03:00",
        fim: "2027-02-31T12:00:00-03:00",
        finalidade: "Teste data inválida",
      });
    expect(badDate.status).toBe(400);
    expect(badDate.body.code).toBe("VALIDATION_ERROR");

    const analytics = await request(app)
      .get("/api/analytics/resumo")
      .set("Authorization", `Bearer ${tecnicoToken}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.janela_dias).toBe(30);
    expect(analytics.body.horarios_pico).toHaveLength(90);
    expect(analytics.body.ocupacao_por_laboratorio.length).toBeGreaterThanOrEqual(4);
    expect(analytics.body.metricas_perfis).toHaveLength(3);

    const audit = await request(app)
      .get("/api/auditoria?page=1&pageSize=15")
      .set("Authorization", `Bearer ${tecnicoToken}`);
    expect(audit.status).toBe(200);
    expect(audit.body.data.length).toBeGreaterThan(0);

    const meta = await request(app)
      .get("/api/postgres-xray/metadata")
      .set("Authorization", `Bearer ${tecnicoToken}`);
    expect(meta.status).toBe(200);
    const names = meta.body.items.map((item: { nome: string }) => item.nome);
    expect(names).toContain("excl_conflito_horario");
    expect(names).toContain("trg_bloquear_alteracao_log_reservas");
    expect(names).toContain("fn_criar_reserva_recorrente");
    expect(names).toContain("vw_ocupacao_laboratorios");

    const simConflict = await request(app)
      .post("/api/postgres-xray/simular-conflito")
      .set("Authorization", `Bearer ${tecnicoToken}`)
      .send({});
    expect(simConflict.status).toBe(200);
    expect(simConflict.body.bloqueadoPeloPostgres).toBe(true);
    expect(simConflict.body.pgCode).toBe("23P01");
    expect(simConflict.body.registrosAlterados).toBe(0);

    const simLog = await request(app)
      .post("/api/postgres-xray/simular-imutabilidade-log")
      .set("Authorization", `Bearer ${tecnicoToken}`);
    expect(simLog.status).toBe(200);
    expect(simLog.body.bloqueadoPeloPostgres).toBe(true);
    expect(simLog.body.pgCode).toBe("P0001");
    expect(simLog.body.registrosAlterados).toBe(0);

    const simRec = await request(app)
      .post("/api/postgres-xray/simular-recorrencia-rollback")
      .set("Authorization", `Bearer ${tecnicoToken}`);
    expect(simRec.status).toBe(200);
    expect(simRec.body.bloqueadoPeloPostgres).toBe(true);
    expect(simRec.body.pgCode).toBe("23P01");
    expect(simRec.body.semanaConflitante).toBe(3);
    expect(simRec.body.reservasPersistidas).toBe(0);
  });

  // Escritas em `reservas` geram trilha append-only irreversível em `log_reservas`;
  // ativar apenas sob demanda com RUN_LIVE_WRITE_TESTS=true para não poluir o banco de demonstração.
  describe.runIf(RUN_LIVE_WRITE_TESTS)(
    "Escrita em Reservas (opt-in via RUN_LIVE_WRITE_TESTS=true)",
    () => {
      it("ciclo completo pontual + recorrente no Supabase real", async () => {
        const monday = getFarFutureMonday(32);
        const inicio = `${monday}T10:00:00-03:00`;
        const fim = `${monday}T12:00:00-03:00`;

        const created = await request(app)
          .post("/api/reservas")
          .set("Authorization", `Bearer ${monitorToken}`)
          .send({
            laboratorio_id: activeLabId,
            inicio,
            fim,
            finalidade: "[TEST-INT] Ciclo Opt-In",
          });
        expect(created.status).toBe(201);
        expect(created.body.status).toBe("pendente");

        const cancelled = await request(app)
          .patch(`/api/reservas/${created.body.id}/cancelar`)
          .set("Authorization", `Bearer ${monitorToken}`)
          .send({ motivo: "Encerramento do teste opt-in", cancelar_serie: false });
        expect(cancelled.status).toBe(200);
      });
    }
  );
});
