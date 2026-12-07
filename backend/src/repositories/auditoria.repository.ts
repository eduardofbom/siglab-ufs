import { query } from "../config/db";
import type { ListAuditoriaQuery } from "../schemas/auditoria.schemas";
import type { LogReservaItem, StatusReserva, TipoEventoLog } from "../types/api";

interface LogReservaRow {
  id: string | number;
  reserva_id: number;
  laboratorio_nome: string | null;
  acao: TipoEventoLog;
  status_anterior: StatusReserva | null;
  status_novo: StatusReserva;
  laboratorio_anterior_id: number | null;
  laboratorio_novo_id: number | null;
  periodo_anterior_inicio: Date | string | null;
  periodo_anterior_fim: Date | string | null;
  periodo_novo_inicio: Date | string | null;
  periodo_novo_fim: Date | string | null;
  alterado_por_nome: string | null;
  motivo: string | null;
  alterado_em: Date | string;
}

interface CountRow {
  total: string;
}

function toNullableIso(value: Date | string | null): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function mapLog(row: LogReservaRow): LogReservaItem {
  return {
    id: Number(row.id),
    reserva_id: Number(row.reserva_id),
    laboratorio_nome: row.laboratorio_nome,
    acao: row.acao,
    status_anterior: row.status_anterior,
    status_novo: row.status_novo,
    laboratorio_anterior_id:
      row.laboratorio_anterior_id !== null
        ? Number(row.laboratorio_anterior_id)
        : null,
    laboratorio_novo_id:
      row.laboratorio_novo_id !== null ? Number(row.laboratorio_novo_id) : null,
    periodo_anterior_inicio: toNullableIso(row.periodo_anterior_inicio),
    periodo_anterior_fim: toNullableIso(row.periodo_anterior_fim),
    periodo_novo_inicio: toNullableIso(row.periodo_novo_inicio),
    periodo_novo_fim: toNullableIso(row.periodo_novo_fim),
    alterado_por_nome: row.alterado_por_nome,
    motivo: row.motivo,
    alterado_em:
      row.alterado_em instanceof Date
        ? row.alterado_em.toISOString()
        : row.alterado_em,
  };
}

const LOG_SELECT_FIELDS = `
  lr.id,
  lr.reserva_id,
  COALESCE(l_new.nome, l_res.nome) AS laboratorio_nome,
  lr.acao,
  lr.status_anterior,
  lr.status_novo,
  lr.laboratorio_anterior_id,
  lr.laboratorio_novo_id,
  lower(lr.periodo_anterior) AS periodo_anterior_inicio,
  upper(lr.periodo_anterior) AS periodo_anterior_fim,
  lower(lr.periodo_novo) AS periodo_novo_inicio,
  upper(lr.periodo_novo) AS periodo_novo_fim,
  u.nome AS alterado_por_nome,
  lr.motivo,
  lr.alterado_em
`;

const LOG_FROM_JOIN = `
  FROM public.log_reservas lr
  LEFT JOIN public.reservas r ON r.id = lr.reserva_id
  LEFT JOIN public.laboratorios l_new ON l_new.id = lr.laboratorio_novo_id
  LEFT JOIN public.laboratorios l_res ON l_res.id = r.laboratorio_id
  LEFT JOIN public.usuarios u ON u.id = lr.alterado_por
`;

export const auditoriaRepository = {
  async findAll(
    filters: ListAuditoriaQuery
  ): Promise<{ items: LogReservaItem[]; totalItems: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.reserva_id !== undefined) {
      params.push(filters.reserva_id);
      conditions.push(`lr.reserva_id = $${params.length}`);
    }

    if (filters.laboratorio_id !== undefined) {
      params.push(filters.laboratorio_id);
      conditions.push(
        `(lr.laboratorio_novo_id = $${params.length} OR lr.laboratorio_anterior_id = $${params.length} OR r.laboratorio_id = $${params.length})`
      );
    }

    if (filters.alterado_por !== undefined) {
      params.push(filters.alterado_por);
      conditions.push(`lr.alterado_por = $${params.length}`);
    }

    if (filters.acao !== undefined) {
      params.push(filters.acao);
      conditions.push(`lr.acao = $${params.length}`);
    }

    if (filters.de !== undefined) {
      params.push(filters.de);
      conditions.push(`lr.alterado_em >= $${params.length}::timestamptz`);
    }

    if (filters.ate !== undefined) {
      params.push(filters.ate);
      conditions.push(`lr.alterado_em <= $${params.length}::timestamptz`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countResult = await query<CountRow>(
      `SELECT COUNT(*)::TEXT AS total ${LOG_FROM_JOIN} ${whereClause}`,
      params
    );
    const totalItems = Number(countResult.rows[0]?.total ?? 0);

    const offset = (filters.page - 1) * filters.pageSize;
    const dataParams = [...params, filters.pageSize, offset];

    const dataResult = await query<LogReservaRow>(
      `SELECT ${LOG_SELECT_FIELDS}
       ${LOG_FROM_JOIN}
       ${whereClause}
       ORDER BY lr.alterado_em DESC, lr.id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return {
      items: dataResult.rows.map(mapLog),
      totalItems,
    };
  },

  async findByReservaId(reservaId: number): Promise<LogReservaItem[]> {
    const result = await query<LogReservaRow>(
      `SELECT ${LOG_SELECT_FIELDS}
       ${LOG_FROM_JOIN}
       WHERE lr.reserva_id = $1
       ORDER BY lr.alterado_em ASC, lr.id ASC`,
      [reservaId]
    );
    return result.rows.map(mapLog);
  },
};
