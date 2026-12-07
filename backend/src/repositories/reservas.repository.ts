import type { PoolClient } from "pg";
import { query } from "../config/db";
import type { ListReservasQuery } from "../schemas/reservas.schemas";
import type {
  DisponibilidadeLaboratorio,
  PerfilUsuario,
  ReservaItem,
  StatusReserva,
  TipoLaboratorio,
} from "../types/api";

interface ReservaViewRow {
  id: number;
  laboratorio_id: number;
  laboratorio_nome: string;
  laboratorio_tipo: TipoLaboratorio;
  usuario_id: number;
  usuario_nome: string;
  usuario_perfil: PerfilUsuario;
  grupo_recorrencia_id: string | null;
  inicio: Date | string;
  fim: Date | string;
  duracao_minutos: number;
  finalidade: string;
  status: StatusReserva;
  motivo_cancelamento: string | null;
  criado_em: Date | string;
  atualizado_em: Date | string;
}

interface DisponibilidadeRow {
  id: number;
  nome: string;
  tipo: TipoLaboratorio;
  capacidade: number;
  ativo: boolean;
  disponivel: boolean;
  motivo: string | null;
}

interface IdRow {
  id: number;
}

interface RecorrenteRow {
  id: number;
  grupo_recorrencia_id: string;
}

interface CountRow {
  total: string;
}

interface OwnerRow {
  usuario_id: number;
}

export interface LockedReservaRow {
  id: number;
  usuario_id: number;
  status: StatusReserva;
  grupo_recorrencia_id: string | null;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function mapReserva(row: ReservaViewRow): ReservaItem {
  return {
    id: Number(row.id),
    laboratorio_id: Number(row.laboratorio_id),
    laboratorio_nome: row.laboratorio_nome,
    laboratorio_tipo: row.laboratorio_tipo,
    usuario_id: Number(row.usuario_id),
    usuario_nome: row.usuario_nome,
    usuario_perfil: row.usuario_perfil,
    grupo_recorrencia_id: row.grupo_recorrencia_id,
    inicio: toIso(row.inicio),
    fim: toIso(row.fim),
    duracao_minutos: Number(row.duracao_minutos),
    finalidade: row.finalidade,
    status: row.status,
    motivo_cancelamento: row.motivo_cancelamento,
    criado_em: toIso(row.criado_em),
    atualizado_em: toIso(row.atualizado_em),
  };
}

export const reservasRepository = {
  async findAll(
    filters: ListReservasQuery
  ): Promise<{ items: ReservaItem[]; totalItems: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.laboratorio_id !== undefined) {
      params.push(filters.laboratorio_id);
      conditions.push(`laboratorio_id = $${params.length}`);
    }

    if (filters.usuario_id !== undefined) {
      params.push(filters.usuario_id);
      conditions.push(`usuario_id = $${params.length}`);
    }

    if (filters.status !== undefined) {
      params.push(filters.status);
      conditions.push(`status = $${params.length}`);
    } else if (!filters.incluir_canceladas) {
      conditions.push(`status <> 'cancelada'`);
    }

    if (filters.de !== undefined) {
      params.push(filters.de);
      conditions.push(`fim > $${params.length}::timestamptz`);
    }

    if (filters.ate !== undefined) {
      params.push(filters.ate);
      conditions.push(`inicio < $${params.length}::timestamptz`);
    }

    if (filters.grupo_recorrencia_id !== undefined) {
      params.push(filters.grupo_recorrencia_id);
      conditions.push(`grupo_recorrencia_id = $${params.length}::uuid`);
    }

    if (filters.busca && filters.busca.length > 0) {
      params.push(`%${filters.busca}%`);
      conditions.push(
        `(finalidade ILIKE $${params.length} OR usuario_nome ILIKE $${params.length} OR laboratorio_nome ILIKE $${params.length})`
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countResult = await query<CountRow>(
      `SELECT COUNT(*)::TEXT AS total FROM public.vw_agenda_reservas ${whereClause}`,
      params
    );
    const totalItems = Number(countResult.rows[0]?.total ?? 0);

    const offset = (filters.page - 1) * filters.pageSize;
    const dataParams = [...params, filters.pageSize, offset];

    const dataResult = await query<ReservaViewRow>(
      `SELECT *
       FROM public.vw_agenda_reservas
       ${whereClause}
       ORDER BY inicio ASC, id ASC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return {
      items: dataResult.rows.map(mapReserva),
      totalItems,
    };
  },

  async findById(id: number, client?: PoolClient): Promise<ReservaItem | null> {
    const sql = `SELECT * FROM public.vw_agenda_reservas WHERE id = $1 LIMIT 1`;
    const result = client
      ? await client.query<ReservaViewRow>(sql, [id])
      : await query<ReservaViewRow>(sql, [id]);
    const row = result.rows[0];
    return row ? mapReserva(row) : null;
  },

  async findByIds(ids: number[], client?: PoolClient): Promise<ReservaItem[]> {
    if (ids.length === 0) {
      return [];
    }
    const sql = `
      SELECT *
      FROM public.vw_agenda_reservas
      WHERE id = ANY($1::int[])
      ORDER BY inicio ASC, id ASC
    `;
    const result = client
      ? await client.query<ReservaViewRow>(sql, [ids])
      : await query<ReservaViewRow>(sql, [ids]);
    return result.rows.map(mapReserva);
  },

  async checkAvailability(
    inicio: string,
    fim: string
  ): Promise<DisponibilidadeLaboratorio[]> {
    const result = await query<DisponibilidadeRow>(
      `SELECT id, nome, tipo, capacidade, ativo, disponivel, motivo
       FROM public.fn_verificar_disponibilidade($1::timestamptz, $2::timestamptz)`,
      [inicio, fim]
    );
    return result.rows.map((row) => ({
      id: Number(row.id),
      nome: row.nome,
      tipo: row.tipo,
      capacidade: Number(row.capacidade),
      ativo: Boolean(row.ativo),
      disponivel: Boolean(row.disponivel),
      motivo: row.motivo,
    }));
  },

  async insertPontual(
    client: PoolClient,
    input: {
      laboratorio_id: number;
      usuario_id: number;
      inicio: string;
      fim: string;
      finalidade: string;
    }
  ): Promise<number> {
    const result = await client.query<IdRow>(
      `INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
       VALUES ($1, $2, tstzrange($3::timestamptz, $4::timestamptz, '[)'), $5)
       RETURNING id`,
      [
        input.laboratorio_id,
        input.usuario_id,
        input.inicio,
        input.fim,
        input.finalidade,
      ]
    );
    return Number(result.rows[0].id);
  },

  async insertRecorrente(
    client: PoolClient,
    input: {
      laboratorio_id: number;
      usuario_id: number;
      inicio: string;
      fim: string;
      finalidade: string;
      semanas: number;
    }
  ): Promise<{ grupoRecorrenciaId: string; ids: number[] }> {
    const result = await client.query<RecorrenteRow>(
      `SELECT id, grupo_recorrencia_id
       FROM public.fn_criar_reserva_recorrente(
         $1::integer,
         $2::integer,
         $3::timestamptz,
         $4::timestamptz,
         $5::varchar,
         $6::integer
       )`,
      [
        input.laboratorio_id,
        input.usuario_id,
        input.inicio,
        input.fim,
        input.finalidade,
        input.semanas,
      ]
    );
    return {
      grupoRecorrenciaId: result.rows[0]?.grupo_recorrencia_id ?? "",
      ids: result.rows.map((row) => Number(row.id)),
    };
  },

  async lockByIdForUpdate(
    client: PoolClient,
    id: number
  ): Promise<LockedReservaRow | null> {
    const result = await client.query<LockedReservaRow>(
      `SELECT id, usuario_id, status, grupo_recorrencia_id
       FROM public.reservas
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      id: Number(row.id),
      usuario_id: Number(row.usuario_id),
      status: row.status,
      grupo_recorrencia_id: row.grupo_recorrencia_id,
    };
  },

  async approve(client: PoolClient, id: number): Promise<void> {
    await client.query(
      `UPDATE public.reservas SET status = 'confirmada' WHERE id = $1`,
      [id]
    );
  },

  async reschedule(
    client: PoolClient,
    input: {
      id: number;
      laboratorio_id: number;
      inicio: string;
      fim: string;
      status?: StatusReserva;
    }
  ): Promise<void> {
    if (input.status !== undefined) {
      await client.query(
        `UPDATE public.reservas
         SET laboratorio_id = $1,
             periodo = tstzrange($2::timestamptz, $3::timestamptz, '[)'),
             status = $4
         WHERE id = $5`,
        [input.laboratorio_id, input.inicio, input.fim, input.status, input.id]
      );
      return;
    }

    await client.query(
      `UPDATE public.reservas
       SET laboratorio_id = $1,
           periodo = tstzrange($2::timestamptz, $3::timestamptz, '[)')
       WHERE id = $4`,
      [input.laboratorio_id, input.inicio, input.fim, input.id]
    );
  },

  async cancelSingle(
    client: PoolClient,
    id: number,
    motivo: string
  ): Promise<void> {
    await client.query(
      `UPDATE public.reservas
       SET status = 'cancelada',
           motivo_cancelamento = $1
       WHERE id = $2`,
      [motivo, id]
    );
  },

  async findDistinctActiveSeriesOwners(
    client: PoolClient,
    grupoRecorrenciaId: string
  ): Promise<number[]> {
    const result = await client.query<OwnerRow>(
      `SELECT DISTINCT usuario_id
       FROM public.reservas
       WHERE grupo_recorrencia_id = $1::uuid
         AND status <> 'cancelada'
         AND lower(periodo) > NOW()`,
      [grupoRecorrenciaId]
    );
    return result.rows.map((row) => Number(row.usuario_id));
  },

  async cancelSeries(
    client: PoolClient,
    grupoRecorrenciaId: string,
    motivo: string
  ): Promise<number[]> {
    const result = await client.query<IdRow>(
      `SELECT id
       FROM public.fn_cancelar_serie_reservas($1::uuid, $2::text)`,
      [grupoRecorrenciaId, motivo]
    );
    return result.rows.map((row) => Number(row.id));
  },
};
