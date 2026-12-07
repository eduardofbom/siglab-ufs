import { getPool, query } from "../config/db";
import type {
  SimulacaoConflitoResponse,
  SimulacaoImutabilidadeResponse,
  SimulacaoRecorrenciaRollbackResponse,
  XrayMetadataItem,
} from "../types/api";
import { AppError } from "../utils/app-error";
import { isPgError } from "../utils/pg-errors";

interface ConstraintCatalogRow {
  nome: string;
  tabela: string;
  contype: string;
  definicao: string;
}

interface TriggerCatalogRow {
  nome: string;
  tabela: string;
  definicao: string;
}

interface FunctionCatalogRow {
  nome: string;
  definicao: string;
}

interface ViewCatalogRow {
  nome: string;
  definicao: string;
}

interface ActiveReservaSampleRow {
  id: number;
  laboratorio_id: number;
  usuario_id: number;
  inicio: Date | string;
  fim: Date | string;
}

interface IdRow {
  id: number;
}

interface CountRow {
  total: string;
}

const OBJECT_DESCRIPTIONS: Record<string, string> = {
  excl_conflito_horario:
    "Bloqueio nativo anti-conflito usando índice GiST (btree_gist) + operador && em TSTZRANGE [) para reservas ativas.",
  chk_janela_funcionamento_ufs:
    "Restringe reservas ao mesmo dia civil, de segunda a sábado (ISODOW 1..6), das 07:00 às 22:15 em America/Maceio.",
  chk_duracao_permitida:
    "Garante duração mínima de 45 minutos e máxima de 3 horas diretamente no SGBD.",
  chk_periodo_valido:
    "Garante intervalo TSTZRANGE finito, não-vazio e semiaberto [) permitindo reservas encostadas sem conflito.",
  chk_motivo_cancelamento_obrigatorio:
    "Exige justificativa com pelo menos 3 caracteres sempre que status = 'cancelada'.",
  chk_laboratorio_capacidade_valida:
    "Valida lotação do laboratório entre 1 e 200 lugares.",
  trg_validar_e_preparar_reserva:
    "Valida laboratório/usuário ativos, bloqueia passado e define status automático por perfil (professor/tecnico -> confirmada; monitor -> pendente).",
  trg_auditar_reserva:
    "Grava trilha automática de auditoria em log_reservas capturando autor via app.current_user_id ou auth.uid().",
  trg_bloquear_alteracao_log_reservas:
    "Proteção append-only: impede qualquer UPDATE ou DELETE na tabela log_reservas lançando SQLSTATE P0001.",
  fn_criar_reserva_recorrente:
    "Cria de 2 a 16 semanas consecutivas sob o mesmo grupo_recorrencia_id com rollback atômico integral em conflito 23P01.",
  fn_cancelar_serie_reservas:
    "Cancela atomicamente todas as ocorrências futuras ativas de uma série recorrente com motivo obrigatório.",
  fn_verificar_disponibilidade:
    "Consulta disponibilidade de todos os laboratórios usando o operador de sobreposição && em TSTZRANGE.",
  vw_agenda_reservas:
    "View operacional que une reservas, laboratórios e usuários expondo inicio, fim e duracao_minutos.",
  vw_ocupacao_laboratorios:
    "View analítica com CTE + FILTER (WHERE ...) calculando taxa de ocupação (%) na janela útil de 15,25h/dia (30 dias).",
  vw_horarios_pico:
    "View analítica com generate_series (Seg–Sáb x 07h–21h) gerando matriz completa para o mapa de calor.",
  vw_metricas_usuarios_perfis:
    "View analítica com Window Functions (RANK() OVER e SUM() OVER PARTITION BY perfil) para ranking e totais.",
};

function describeObject(nome: string, fallback: string): string {
  return OBJECT_DESCRIPTIONS[nome] ?? fallback;
}

function getFutureSafeMondayWindow(weeksAhead: number): {
  inicio: string;
  fim: string;
} {
  const base = new Date();
  base.setUTCDate(base.getUTCDate() + weeksAhead * 7);
  // Ajusta para segunda-feira (getUTCDay(): 0=dom, 1=seg, ...)
  const day = base.getUTCDay();
  const diffToMonday = day === 1 ? 0 : day === 0 ? 1 : 8 - day;
  base.setUTCDate(base.getUTCDate() + diffToMonday);

  const year = base.getUTCFullYear();
  const month = String(base.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(base.getUTCDate()).padStart(2, "0");

  return {
    inicio: `${year}-${month}-${dd}T10:00:00-03:00`,
    fim: `${year}-${month}-${dd}T12:00:00-03:00`,
  };
}

export const postgresXrayRepository = {
  async getMetadata(): Promise<XrayMetadataItem[]> {
    const [constraintsRes, triggersRes, functionsRes, viewsRes] = await Promise.all([
      query<ConstraintCatalogRow>(`
        SELECT
          c.conname AS nome,
          rel.relname AS tabela,
          c.contype::text AS contype,
          pg_get_constraintdef(c.oid, true) AS definicao
        FROM pg_constraint c
        INNER JOIN pg_class rel ON rel.oid = c.conrelid
        INNER JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
        WHERE nsp.nspname = 'public'
          AND rel.relname IN ('laboratorios', 'usuarios', 'reservas', 'log_reservas')
          AND c.contype IN ('x', 'c', 'u')
        ORDER BY
          CASE c.contype WHEN 'x' THEN 1 WHEN 'c' THEN 2 ELSE 3 END,
          rel.relname,
          c.conname
      `),
      query<TriggerCatalogRow>(`
        SELECT
          t.tgname AS nome,
          rel.relname AS tabela,
          pg_get_triggerdef(t.oid, true) AS definicao
        FROM pg_trigger t
        INNER JOIN pg_class rel ON rel.oid = t.tgrelid
        INNER JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
        WHERE nsp.nspname = 'public'
          AND rel.relname IN ('laboratorios', 'usuarios', 'reservas', 'log_reservas')
          AND NOT t.tgisinternal
        ORDER BY rel.relname, t.tgname
      `),
      query<FunctionCatalogRow>(`
        SELECT
          p.proname AS nome,
          pg_get_functiondef(p.oid) AS definicao
        FROM pg_proc p
        INNER JOIN pg_namespace nsp ON nsp.oid = p.pronamespace
        WHERE nsp.nspname = 'public'
          AND p.proname LIKE 'fn_%'
        ORDER BY p.proname
      `),
      query<ViewCatalogRow>(`
        SELECT
          viewname AS nome,
          definition AS definicao
        FROM pg_views
        WHERE schemaname = 'public'
          AND viewname LIKE 'vw_%'
        ORDER BY viewname
      `),
    ]);

    const items: XrayMetadataItem[] = [
      ...constraintsRes.rows.map((row) => ({
        categoria: "constraint" as const,
        nome: row.nome,
        tabela: row.tabela,
        descricao: describeObject(
          row.nome,
          `Constraint declarativa na tabela public.${row.tabela}.`
        ),
        sql: `ALTER TABLE public.${row.tabela} ADD CONSTRAINT ${row.nome} ${row.definicao};`,
      })),
      ...triggersRes.rows.map((row) => ({
        categoria: "trigger" as const,
        nome: row.nome,
        tabela: row.tabela,
        descricao: describeObject(
          row.nome,
          `Trigger ativa na tabela public.${row.tabela}.`
        ),
        sql: `${row.definicao};`,
      })),
      ...functionsRes.rows.map((row) => ({
        categoria: "funcao" as const,
        nome: row.nome,
        tabela: null,
        descricao: describeObject(
          row.nome,
          `Função PL/pgSQL / SQL registrada no schema public.`
        ),
        sql: row.definicao,
      })),
      ...viewsRes.rows.map((row) => ({
        categoria: "view" as const,
        nome: row.nome,
        tabela: null,
        descricao: describeObject(
          row.nome,
          `View SQL analítica/operacional no schema public.`
        ),
        sql: `CREATE OR REPLACE VIEW public.${row.nome} AS\n${row.definicao}`,
      })),
    ];

    return items;
  },

  async simulateConflict(
    actorId: number,
    reservaId?: number
  ): Promise<SimulacaoConflitoResponse> {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL lock_timeout = '3s'");
      await client.query("SELECT set_config('app.current_user_id', $1, true)", [
        String(actorId),
      ]);

      let target: ActiveReservaSampleRow | null = null;

      if (reservaId !== undefined) {
        const res = await client.query<ActiveReservaSampleRow>(
          `SELECT r.id, r.laboratorio_id, r.usuario_id, lower(r.periodo) AS inicio, upper(r.periodo) AS fim
           FROM public.reservas r
           INNER JOIN public.laboratorios l ON l.id = r.laboratorio_id
           WHERE r.id = $1 AND r.status <> 'cancelada' AND lower(r.periodo) > NOW() AND l.ativo = TRUE
           LIMIT 1`,
          [reservaId]
        );
        target = res.rows[0] ?? null;
      }

      if (!target) {
        const res = await client.query<ActiveReservaSampleRow>(
          `SELECT r.id, r.laboratorio_id, r.usuario_id, lower(r.periodo) AS inicio, upper(r.periodo) AS fim
           FROM public.reservas r
           INNER JOIN public.laboratorios l ON l.id = r.laboratorio_id
           WHERE r.status <> 'cancelada' AND lower(r.periodo) > NOW() AND l.ativo = TRUE
           ORDER BY lower(r.periodo) ASC
           LIMIT 1`
        );
        target = res.rows[0] ?? null;
      }

      if (!target) {
        const labRes = await client.query<IdRow>(
          `SELECT id FROM public.laboratorios WHERE ativo = TRUE ORDER BY id ASC LIMIT 1`
        );
        const labId = labRes.rows[0]?.id;
        if (!labId) {
          throw new AppError({
            status: 422,
            code: "BUSINESS_RULE_VIOLATION",
            message:
              "Não há laboratórios ativos disponíveis para executar a simulação de conflito.",
          });
        }

        const window = getFutureSafeMondayWindow(30);
        const inserted = await client.query<ActiveReservaSampleRow>(
          `INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
           VALUES ($1, $2, tstzrange($3::timestamptz, $4::timestamptz, '[)'), '[RAIO-X] Reserva temporária base')
           RETURNING id, laboratorio_id, usuario_id, lower(periodo) AS inicio, upper(periodo) AS fim`,
          [labId, actorId, window.inicio, window.fim]
        );
        target = inserted.rows[0];
      }

      const inicioIso =
        target.inicio instanceof Date
          ? target.inicio.toISOString()
          : target.inicio;
      const fimIso =
        target.fim instanceof Date ? target.fim.toISOString() : target.fim;

      const sqlExecutado = `INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)\nVALUES (${target.laboratorio_id}, ${actorId}, tstzrange('${inicioIso}', '${fimIso}', '[)'), '[SIMULAÇÃO RAIO-X] Teste real de conflito EXCLUDE');`;

      await client.query("SAVEPOINT sp_simular_conflito");
      try {
        await client.query(
          `INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
           VALUES ($1, $2, tstzrange($3::timestamptz, $4::timestamptz, '[)'), '[SIMULAÇÃO RAIO-X] Teste real de conflito EXCLUDE')`,
          [target.laboratorio_id, actorId, inicioIso, fimIso]
        );

        await client.query("ROLLBACK TO SAVEPOINT sp_simular_conflito");
        throw new AppError({
          status: 500,
          code: "INTERNAL_ERROR",
          message: "Inesperado: o PostgreSQL não bloqueou o conflito simulado.",
        });
      } catch (err) {
        await client.query("ROLLBACK TO SAVEPOINT sp_simular_conflito");
        if (isPgError(err) && err.code === "23P01") {
          return {
            bloqueadoPeloPostgres: true,
            sqlExecutado,
            pgCode: err.code,
            constraint: err.constraint ?? "excl_conflito_horario",
            mensagemPostgres: err.message ?? "Conflito de horário detectado pelo EXCLUDE.",
            detail: err.detail ?? null,
            reservaBaseId: Number(target.id),
            registrosAlterados: 0,
          };
        }
        throw err;
      }
    } finally {
      await client.query("ROLLBACK").catch(() => undefined);
      client.release();
    }
  },

  async simulateLogImmutability(): Promise<SimulacaoImutabilidadeResponse> {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL lock_timeout = '3s'");

      const latestLog = await client.query<IdRow>(
        `SELECT id FROM public.log_reservas ORDER BY id DESC LIMIT 1`
      );
      const logId = latestLog.rows[0]?.id;
      if (!logId) {
        throw new AppError({
          status: 422,
          code: "BUSINESS_RULE_VIOLATION",
          message: "Não existem registros em log_reservas para simular imutabilidade.",
        });
      }

      const sqlExecutado = `DELETE FROM public.log_reservas WHERE id = ${logId};`;

      await client.query("SAVEPOINT sp_simular_log");
      try {
        await client.query(`DELETE FROM public.log_reservas WHERE id = $1`, [logId]);
        await client.query("ROLLBACK TO SAVEPOINT sp_simular_log");
        throw new AppError({
          status: 500,
          code: "INTERNAL_ERROR",
          message: "Inesperado: o trigger append-only não bloqueou o DELETE em log_reservas.",
        });
      } catch (err) {
        await client.query("ROLLBACK TO SAVEPOINT sp_simular_log");
        if (isPgError(err) && err.code === "P0001") {
          return {
            bloqueadoPeloPostgres: true,
            sqlExecutado,
            pgCode: err.code,
            trigger: "trg_bloquear_alteracao_log_reservas",
            mensagemPostgres:
              err.message ??
              "A tabela log_reservas é imutável (append-only): operações de DELETE são proibidas.",
            registrosAlterados: 0,
          };
        }
        throw err;
      }
    } finally {
      await client.query("ROLLBACK").catch(() => undefined);
      client.release();
    }
  },

  async simulateRecurrenceRollback(
    actorId: number
  ): Promise<SimulacaoRecorrenciaRollbackResponse> {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL lock_timeout = '3s'");
      await client.query("SELECT set_config('app.current_user_id', $1, true)", [
        String(actorId),
      ]);

      const labRes = await client.query<IdRow>(
        `SELECT id FROM public.laboratorios WHERE ativo = TRUE ORDER BY id ASC LIMIT 1`
      );
      const labId = labRes.rows[0]?.id;
      if (!labId) {
        throw new AppError({
          status: 422,
          code: "BUSINESS_RULE_VIOLATION",
          message:
            "Não há laboratórios ativos disponíveis para simular rollback atômico de recorrência.",
        });
      }

      // Escolhe janela futura distante aleatorizada (40..64 sem.) para evitar contenção de locks em execuções simultâneas
      const randomWeeksAhead = 40 + Math.floor(Math.random() * 25);
      const windowBase = getFutureSafeMondayWindow(randomWeeksAhead);
      const weeks = 4;
      const conflictWeekIndex = 2; // semana 3 de 4

      const blockerInicioRes = await client.query<{ inicio: Date; fim: Date }>(
        `SELECT
           (($1::timestamptz AT TIME ZONE 'America/Maceio') + ($3 * INTERVAL '7 days')) AT TIME ZONE 'America/Maceio' AS inicio,
           (($2::timestamptz AT TIME ZONE 'America/Maceio') + ($3 * INTERVAL '7 days')) AT TIME ZONE 'America/Maceio' AS fim`,
        [windowBase.inicio, windowBase.fim, conflictWeekIndex]
      );
      const blockerWindow = blockerInicioRes.rows[0];

      // Remove eventuais colisões nessa janela distante apenas dentro desta transação (será tudo revertido no ROLLBACK)
      await client.query(
        `UPDATE public.reservas
         SET status = 'cancelada', motivo_cancelamento = 'Isolamento temporário de simulação'
         WHERE laboratorio_id = $1
           AND status <> 'cancelada'
           AND lower(periodo) > NOW()
           AND periodo && tstzrange($2::timestamptz, ($3::timestamptz + INTERVAL '28 days'), '[)')`,
        [labId, windowBase.inicio, windowBase.fim]
      );

      // Planta conflito controlado na semana 3 de 4
      await client.query(
        `INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
         VALUES ($1, $2, tstzrange($3::timestamptz, $4::timestamptz, '[)'), '[RAIO-X] Bloqueador na semana 3')`,
        [labId, actorId, blockerWindow.inicio, blockerWindow.fim]
      );

      const finalidadeSerie = "[SIMULAÇÃO RAIO-X] Série recorrente 4 semanas";
      const sqlExecutado = `SELECT * FROM public.fn_criar_reserva_recorrente(\n  p_laboratorio_id := ${labId},\n  p_usuario_id     := ${actorId},\n  p_inicio         := '${windowBase.inicio}'::timestamptz,\n  p_fim            := '${windowBase.fim}'::timestamptz,\n  p_finalidade     := '${finalidadeSerie}',\n  p_semanas        := ${weeks}\n);`;

      await client.query("SAVEPOINT sp_simular_recorrencia");
      try {
        await client.query(
          `SELECT * FROM public.fn_criar_reserva_recorrente($1, $2, $3::timestamptz, $4::timestamptz, $5, $6)`,
          [labId, actorId, windowBase.inicio, windowBase.fim, finalidadeSerie, weeks]
        );
        await client.query("ROLLBACK TO SAVEPOINT sp_simular_recorrencia");
        throw new AppError({
          status: 500,
          code: "INTERNAL_ERROR",
          message:
            "Inesperado: fn_criar_reserva_recorrente não disparou conflito na semana 3.",
        });
      } catch (err) {
        await client.query("ROLLBACK TO SAVEPOINT sp_simular_recorrencia");
        if (isPgError(err) && err.code === "23P01") {
          const checkPersisted = await client.query<CountRow>(
            `SELECT COUNT(*)::TEXT AS total FROM public.reservas WHERE finalidade = $1`,
            [finalidadeSerie]
          );
          const reservasPersistidas = Number(checkPersisted.rows[0]?.total ?? 0);

          return {
            bloqueadoPeloPostgres: true,
            sqlExecutado,
            pgCode: err.code,
            constraint: err.constraint ?? "excl_conflito_horario",
            semanasSolicitadas: weeks,
            semanaConflitante: conflictWeekIndex + 1,
            mensagemPostgres:
              err.message ??
              "Conflito na semana 3 de 4 — rollback atômico executado pelo PostgreSQL.",
            detail: err.detail ?? null,
            reservasPersistidas,
          };
        }
        throw err;
      }
    } finally {
      await client.query("ROLLBACK").catch(() => undefined);
      client.release();
    }
  },
};
