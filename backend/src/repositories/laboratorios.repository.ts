import type { PoolClient } from "pg";
import { query } from "../config/db";
import type {
  CreateLaboratorioInput,
  ListLaboratoriosQuery,
  UpdateLaboratorioInput,
} from "../schemas/laboratorios.schemas";
import type { Laboratorio, TipoLaboratorio } from "../types/api";

interface LaboratorioRow {
  id: number;
  nome: string;
  capacidade: number;
  tipo: TipoLaboratorio;
  ativo: boolean;
  criado_em: Date | string;
  atualizado_em: Date | string;
}

interface CountRow {
  total: string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function mapLaboratorio(row: LaboratorioRow): Laboratorio {
  return {
    id: Number(row.id),
    nome: row.nome,
    capacidade: Number(row.capacidade),
    tipo: row.tipo,
    ativo: Boolean(row.ativo),
    criado_em: toIso(row.criado_em),
    atualizado_em: toIso(row.atualizado_em),
  };
}

export const laboratoriosRepository = {
  async findAll(
    filters: ListLaboratoriosQuery
  ): Promise<{ items: Laboratorio[]; totalItems: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.ativo !== undefined) {
      params.push(filters.ativo);
      conditions.push(`ativo = $${params.length}`);
    }

    if (filters.tipo !== undefined) {
      params.push(filters.tipo);
      conditions.push(`tipo = $${params.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countResult = await query<CountRow>(
      `SELECT COUNT(*)::TEXT AS total FROM public.laboratorios ${whereClause}`,
      params
    );
    const totalItems = Number(countResult.rows[0]?.total ?? 0);

    const offset = (filters.page - 1) * filters.pageSize;
    const dataParams = [...params, filters.pageSize, offset];

    const dataResult = await query<LaboratorioRow>(
      `SELECT id, nome, capacidade, tipo, ativo, criado_em, atualizado_em
       FROM public.laboratorios
       ${whereClause}
       ORDER BY nome ASC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return {
      items: dataResult.rows.map(mapLaboratorio),
      totalItems,
    };
  },

  async findById(id: number): Promise<Laboratorio | null> {
    const result = await query<LaboratorioRow>(
      `SELECT id, nome, capacidade, tipo, ativo, criado_em, atualizado_em
       FROM public.laboratorios
       WHERE id = $1`,
      [id]
    );
    const row = result.rows[0];
    return row ? mapLaboratorio(row) : null;
  },

  async create(
    input: CreateLaboratorioInput,
    client?: PoolClient
  ): Promise<Laboratorio> {
    const sql = `
      INSERT INTO public.laboratorios (nome, capacidade, tipo, ativo)
      VALUES ($1, $2, $3, $4)
      RETURNING id, nome, capacidade, tipo, ativo, criado_em, atualizado_em
    `;
    const params = [input.nome, input.capacidade, input.tipo, input.ativo];
    const result = client
      ? await client.query<LaboratorioRow>(sql, params)
      : await query<LaboratorioRow>(sql, params);
    return mapLaboratorio(result.rows[0]);
  },

  async update(
    id: number,
    input: UpdateLaboratorioInput,
    client?: PoolClient
  ): Promise<Laboratorio | null> {
    const assignments: string[] = [];
    const params: unknown[] = [];

    if (input.nome !== undefined) {
      params.push(input.nome);
      assignments.push(`nome = $${params.length}`);
    }
    if (input.capacidade !== undefined) {
      params.push(input.capacidade);
      assignments.push(`capacidade = $${params.length}`);
    }
    if (input.tipo !== undefined) {
      params.push(input.tipo);
      assignments.push(`tipo = $${params.length}`);
    }
    if (input.ativo !== undefined) {
      params.push(input.ativo);
      assignments.push(`ativo = $${params.length}`);
    }

    params.push(id);
    const sql = `
      UPDATE public.laboratorios
      SET ${assignments.join(", ")}
      WHERE id = $${params.length}
      RETURNING id, nome, capacidade, tipo, ativo, criado_em, atualizado_em
    `;

    const result = client
      ? await client.query<LaboratorioRow>(sql, params)
      : await query<LaboratorioRow>(sql, params);
    const row = result.rows[0];
    return row ? mapLaboratorio(row) : null;
  },
};
