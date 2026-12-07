import type { PoolClient } from "pg";
import { query } from "../config/db";
import type { ListUsuariosQuery, UpdateUsuarioInput } from "../schemas/usuarios.schemas";
import type { AuthenticatedUsuario, PerfilUsuario, Usuario } from "../types/api";

interface UsuarioRow {
  id: number;
  auth_user_id: string | null;
  nome: string;
  matricula: string;
  email: string;
  perfil: PerfilUsuario;
  ativo: boolean;
  criado_em: Date | string;
}

interface CountRow {
  total: string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function mapAuthenticatedUsuario(row: UsuarioRow): AuthenticatedUsuario {
  return {
    id: Number(row.id),
    auth_user_id: row.auth_user_id,
    nome: row.nome,
    matricula: row.matricula,
    email: row.email,
    perfil: row.perfil,
    ativo: Boolean(row.ativo),
    criado_em: toIso(row.criado_em),
  };
}

export function stripAuthUserId(user: AuthenticatedUsuario): Usuario {
  return {
    id: user.id,
    nome: user.nome,
    matricula: user.matricula,
    email: user.email,
    perfil: user.perfil,
    ativo: user.ativo,
    criado_em: user.criado_em,
  };
}

export interface CreateUsuarioRowInput {
  authUserId: string;
  nome: string;
  matricula: string;
  email: string;
  perfil: PerfilUsuario;
}

export const usuariosRepository = {
  async findByAuthUserId(authUserId: string): Promise<AuthenticatedUsuario | null> {
    const result = await query<UsuarioRow>(
      `SELECT id, auth_user_id, nome, matricula, email, perfil, ativo, criado_em
       FROM public.usuarios
       WHERE auth_user_id = $1
       LIMIT 1`,
      [authUserId]
    );
    const row = result.rows[0];
    return row ? mapAuthenticatedUsuario(row) : null;
  },

  async findById(id: number, client?: PoolClient): Promise<AuthenticatedUsuario | null> {
    const sql = `
      SELECT id, auth_user_id, nome, matricula, email, perfil, ativo, criado_em
      FROM public.usuarios
      WHERE id = $1
      LIMIT 1
    `;
    const result = client
      ? await client.query<UsuarioRow>(sql, [id])
      : await query<UsuarioRow>(sql, [id]);
    const row = result.rows[0];
    return row ? mapAuthenticatedUsuario(row) : null;
  },

  async findByIdForUpdate(
    id: number,
    client: PoolClient
  ): Promise<AuthenticatedUsuario | null> {
    const result = await client.query<UsuarioRow>(
      `SELECT id, auth_user_id, nome, matricula, email, perfil, ativo, criado_em
       FROM public.usuarios
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );
    const row = result.rows[0];
    return row ? mapAuthenticatedUsuario(row) : null;
  },

  async findAll(
    filters: ListUsuariosQuery
  ): Promise<{ items: Usuario[]; totalItems: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.perfil !== undefined) {
      params.push(filters.perfil);
      conditions.push(`perfil = $${params.length}`);
    }

    if (filters.ativo !== undefined) {
      params.push(filters.ativo);
      conditions.push(`ativo = $${params.length}`);
    }

    if (filters.busca && filters.busca.length > 0) {
      params.push(`%${filters.busca}%`);
      conditions.push(
        `(nome ILIKE $${params.length} OR email ILIKE $${params.length} OR matricula ILIKE $${params.length})`
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countResult = await query<CountRow>(
      `SELECT COUNT(*)::TEXT AS total FROM public.usuarios ${whereClause}`,
      params
    );
    const totalItems = Number(countResult.rows[0]?.total ?? 0);

    const offset = (filters.page - 1) * filters.pageSize;
    const dataParams = [...params, filters.pageSize, offset];

    const dataResult = await query<UsuarioRow>(
      `SELECT id, auth_user_id, nome, matricula, email, perfil, ativo, criado_em
       FROM public.usuarios
       ${whereClause}
       ORDER BY nome ASC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return {
      items: dataResult.rows.map((row) => stripAuthUserId(mapAuthenticatedUsuario(row))),
      totalItems,
    };
  },

  async create(
    input: CreateUsuarioRowInput,
    client?: PoolClient
  ): Promise<AuthenticatedUsuario> {
    const sql = `
      INSERT INTO public.usuarios (auth_user_id, nome, matricula, email, perfil, ativo)
      VALUES ($1, $2, $3, $4, $5, TRUE)
      RETURNING id, auth_user_id, nome, matricula, email, perfil, ativo, criado_em
    `;
    const params = [
      input.authUserId,
      input.nome,
      input.matricula,
      input.email,
      input.perfil,
    ];
    const result = client
      ? await client.query<UsuarioRow>(sql, params)
      : await query<UsuarioRow>(sql, params);
    return mapAuthenticatedUsuario(result.rows[0]);
  },

  async update(
    id: number,
    input: UpdateUsuarioInput,
    client?: PoolClient
  ): Promise<AuthenticatedUsuario | null> {
    const assignments: string[] = [];
    const params: unknown[] = [];

    if (input.nome !== undefined) {
      params.push(input.nome);
      assignments.push(`nome = $${params.length}`);
    }
    if (input.matricula !== undefined) {
      params.push(input.matricula);
      assignments.push(`matricula = $${params.length}`);
    }
    if (input.email !== undefined) {
      params.push(input.email);
      assignments.push(`email = $${params.length}`);
    }
    if (input.perfil !== undefined) {
      params.push(input.perfil);
      assignments.push(`perfil = $${params.length}`);
    }
    if (input.ativo !== undefined) {
      params.push(input.ativo);
      assignments.push(`ativo = $${params.length}`);
    }

    params.push(id);
    const sql = `
      UPDATE public.usuarios
      SET ${assignments.join(", ")}
      WHERE id = $${params.length}
      RETURNING id, auth_user_id, nome, matricula, email, perfil, ativo, criado_em
    `;

    const result = client
      ? await client.query<UsuarioRow>(sql, params)
      : await query<UsuarioRow>(sql, params);
    const row = result.rows[0];
    return row ? mapAuthenticatedUsuario(row) : null;
  },
};
