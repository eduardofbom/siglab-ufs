import type { PoolClient } from "pg";
import { withTransaction } from "../config/db";
import { getSupabaseAdminClient } from "../config/supabase";
import {
  stripAuthUserId,
  usuariosRepository,
  type CreateUsuarioRowInput,
} from "../repositories/usuarios.repository";
import type {
  CreateUsuarioInput,
  ListUsuariosQuery,
  UpdateUsuarioInput,
} from "../schemas/usuarios.schemas";
import type { AuthenticatedUsuario, PaginatedResponse, Usuario } from "../types/api";
import { AppError } from "../utils/app-error";
import { buildPaginationMeta } from "../utils/pagination";

const BAN_DURATION_INDEFINITE = "876000h"; // ~100 anos no Supabase Auth

export interface UsuariosAuthAdminAdapter {
  createUser: (params: {
    email: string;
    password: string;
    email_confirm: boolean;
    user_metadata: Record<string, unknown>;
  }) => Promise<{ data: { user: { id: string } | null }; error: { message: string } | null }>;
  deleteUser: (id: string) => Promise<{ error: { message: string } | null }>;
  updateUserById: (
    id: string,
    attributes: { email?: string; email_confirm?: boolean; ban_duration?: string }
  ) => Promise<{ error: { message: string } | null }>;
}

export interface UsuariosServiceDeps {
  getAdminAuth: () => UsuariosAuthAdminAdapter;
  repo: {
    findAll: (
      filters: ListUsuariosQuery
    ) => Promise<{ items: Usuario[]; totalItems: number }>;
    findById: (
      id: number,
      client?: PoolClient
    ) => Promise<AuthenticatedUsuario | null>;
    findByIdForUpdate: (
      id: number,
      client: PoolClient
    ) => Promise<AuthenticatedUsuario | null>;
    create: (
      input: CreateUsuarioRowInput,
      client?: PoolClient
    ) => Promise<AuthenticatedUsuario>;
    update: (
      id: number,
      input: UpdateUsuarioInput,
      client?: PoolClient
    ) => Promise<AuthenticatedUsuario | null>;
  };
  runTransaction: typeof withTransaction;
}

const defaultDeps: UsuariosServiceDeps = {
  getAdminAuth: () => getSupabaseAdminClient().auth.admin,
  repo: usuariosRepository,
  runTransaction: withTransaction,
};

export function createUsuariosService(deps: UsuariosServiceDeps = defaultDeps) {
  return {
    async list(filters: ListUsuariosQuery): Promise<PaginatedResponse<Usuario>> {
      const { items, totalItems } = await deps.repo.findAll(filters);
      return {
        data: items,
        pagination: buildPaginationMeta(filters.page, filters.pageSize, totalItems),
      };
    },

    async create(input: CreateUsuarioInput): Promise<Usuario> {
      const adminAuth = deps.getAdminAuth();

      const { data: authData, error: authError } = await adminAuth.createUser({
        email: input.email,
        password: input.senhaInicial,
        email_confirm: true,
        user_metadata: {
          nome: input.nome,
          matricula: input.matricula,
          perfil: input.perfil,
        },
      });

      if (authError || !authData.user) {
        const msg = authError?.message?.toLowerCase() ?? "";
        if (
          msg.includes("already") ||
          msg.includes("registered") ||
          msg.includes("exists")
        ) {
          throw new AppError({
            status: 409,
            code: "DUPLICATE_RESOURCE",
            message: "Já existe um usuário cadastrado com este e-mail.",
            pgCode: "23505",
            constraint: "usuarios_email_key",
          });
        }

        throw new AppError({
          status: 422,
          code: "BUSINESS_RULE_VIOLATION",
          message: "Não foi possível provisionar a conta de acesso no Supabase Auth.",
        });
      }

      const authUserId = authData.user.id;

      try {
        const created = await deps.repo.create({
          authUserId,
          nome: input.nome,
          matricula: input.matricula,
          email: input.email,
          perfil: input.perfil,
        });
        return stripAuthUserId(created);
      } catch (dbError) {
        // Compensação explícita inspecionando `{ error }` (deleteUser não lança exceção em falha HTTP)
        try {
          const { error: cleanupError } = await adminAuth.deleteUser(authUserId);
          if (cleanupError) {
            console.error("[SIGLab-UFS Auth] Falha na compensação deleteUser:", {
              authUserId,
              message: cleanupError.message,
            });
          }
        } catch (cleanupException) {
          console.error("[SIGLab-UFS Auth] Exceção na compensação deleteUser:", {
            authUserId,
            message:
              cleanupException instanceof Error
                ? cleanupException.message
                : String(cleanupException),
          });
        }
        throw dbError;
      }
    },

    async update(
      id: number,
      input: UpdateUsuarioInput,
      actorId: number
    ): Promise<Usuario> {
      if (actorId === id && input.ativo === false) {
        throw new AppError({
          status: 422,
          code: "BUSINESS_RULE_VIOLATION",
          message: "Você não pode desativar sua própria conta de técnico.",
        });
      }

      if (actorId === id && input.perfil !== undefined && input.perfil !== "tecnico") {
        throw new AppError({
          status: 422,
          code: "BUSINESS_RULE_VIOLATION",
          message: "Você não pode rebaixar seu próprio perfil de técnico.",
        });
      }

      const existing = await deps.repo.findById(id);
      if (!existing) {
        throw new AppError({
          status: 404,
          code: "NOT_FOUND",
          message: `Usuário #${id} não encontrado.`,
        });
      }

      const emailChanged =
        input.email !== undefined && input.email !== existing.email;
      const ativoChanged =
        input.ativo !== undefined && input.ativo !== existing.ativo;
      const shouldSyncAuth =
        existing.auth_user_id !== null && (emailChanged || ativoChanged);

      // 1. Executa chamada HTTP ao Supabase Auth FORA da transação SQL (evita prender conexão do pool)
      const adminAuth = deps.getAdminAuth();
      if (shouldSyncAuth && existing.auth_user_id) {
        const authPayload: {
          email?: string;
          email_confirm?: boolean;
          ban_duration?: string;
        } = {};
        if (emailChanged) {
          authPayload.email = input.email;
          authPayload.email_confirm = true;
        }
        if (ativoChanged) {
          authPayload.ban_duration = input.ativo
            ? "none"
            : BAN_DURATION_INDEFINITE;
        }

        const { error: authUpdateError } = await adminAuth.updateUserById(
          existing.auth_user_id,
          authPayload
        );
        if (authUpdateError) {
          throw new AppError({
            status: 422,
            code: "BUSINESS_RULE_VIOLATION",
            message:
              "Não foi possível sincronizar a alteração do usuário com o Supabase Auth.",
          });
        }
      }

      // 2. Atualiza PostgreSQL com lock FOR UPDATE; em falha, reverte alteração no Supabase Auth
      try {
        const updated = await deps.runTransaction(async (client) => {
          const locked = await deps.repo.findByIdForUpdate(id, client);
          if (!locked) {
            throw new AppError({
              status: 404,
              code: "NOT_FOUND",
              message: `Usuário #${id} não encontrado.`,
            });
          }

          const row = await deps.repo.update(id, input, client);
          if (!row) {
            throw new AppError({
              status: 404,
              code: "NOT_FOUND",
              message: `Usuário #${id} não encontrado.`,
            });
          }
          return row;
        });

        return stripAuthUserId(updated);
      } catch (dbError) {
        if (shouldSyncAuth && existing.auth_user_id) {
          const revertPayload: {
            email?: string;
            email_confirm?: boolean;
            ban_duration?: string;
          } = {};
          if (emailChanged) {
            revertPayload.email = existing.email;
            revertPayload.email_confirm = true;
          }
          if (ativoChanged) {
            revertPayload.ban_duration = existing.ativo
              ? "none"
              : BAN_DURATION_INDEFINITE;
          }

          try {
            const { error: revertError } = await adminAuth.updateUserById(
              existing.auth_user_id,
              revertPayload
            );
            if (revertError) {
              console.error(
                "[SIGLab-UFS Auth] Falha ao reverter atualização no Supabase Auth:",
                { authUserId: existing.auth_user_id, message: revertError.message }
              );
            }
          } catch (revertException) {
            console.error(
              "[SIGLab-UFS Auth] Exceção ao reverter atualização no Supabase Auth:",
              {
                authUserId: existing.auth_user_id,
                message:
                  revertException instanceof Error
                    ? revertException.message
                    : String(revertException),
              }
            );
          }
        }
        throw dbError;
      }
    },
  };
}

export const usuariosService = createUsuariosService();
