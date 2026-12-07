import { createSupabaseAnonClient, getSupabaseAdminClient } from "../config/supabase";
import { stripAuthUserId, usuariosRepository } from "../repositories/usuarios.repository";
import type { LoginInput, RefreshInput } from "../schemas/auth.schemas";
import type { AuthenticatedUsuario, AuthSessionResponse, DemoAccount } from "../types/api";
import { AppError } from "../utils/app-error";

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    label: "Técnico (Admin)",
    perfil: "tecnico",
    email: "tecnico@siglab.ufs.br",
    resumo: "Gerencia labs, usuários, aprova e cancela reservas",
  },
  {
    label: "Professor",
    perfil: "professor",
    email: "professor@siglab.ufs.br",
    resumo: "Reservas auto-confirmadas e aprova pendências de monitores",
  },
  {
    label: "Monitor",
    perfil: "monitor",
    email: "monitor@siglab.ufs.br",
    resumo: "Reservas entram como pendentes de aprovação",
  },
];

export interface AuthServiceDeps {
  createAnonClient: typeof createSupabaseAnonClient;
  getAdminClient: typeof getSupabaseAdminClient;
  findUserByAuthId: (authUserId: string) => Promise<AuthenticatedUsuario | null>;
}

const defaultDeps: AuthServiceDeps = {
  createAnonClient: createSupabaseAnonClient,
  getAdminClient: getSupabaseAdminClient,
  findUserByAuthId: (authUserId) => usuariosRepository.findByAuthUserId(authUserId),
};

function handleSupabaseAuthFailure(
  error: { status?: number; message?: string } | null,
  invalidMessage: string
): never {
  const status = error?.status;
  if (status && status >= 500) {
    console.error("[SIGLab-UFS Auth] Erro transitório do Supabase Auth:", {
      status,
      message: error?.message,
    });
    throw new AppError({
      status: 503,
      code: "INTERNAL_ERROR",
      message: "Serviço de autenticação temporariamente indisponível. Tente novamente.",
    });
  }
  if (status === 429) {
    throw new AppError({
      status: 429,
      code: "BUSINESS_RULE_VIOLATION",
      message: "Muitas tentativas de autenticação em sequência. Aguarde alguns segundos.",
    });
  }
  throw new AppError({
    status: 401,
    code: "UNAUTHORIZED",
    message: invalidMessage,
  });
}

export function createAuthService(deps: AuthServiceDeps = defaultDeps) {
  return {
    async login(input: LoginInput): Promise<AuthSessionResponse> {
      // Cliente isolado por requisição para evitar contaminação de memória no GoTrueClient
      const anonClient = deps.createAnonClient();
      const { data, error } = await anonClient.auth.signInWithPassword({
        email: input.email,
        password: input.password,
      });

      if (error || !data.session || !data.user) {
        handleSupabaseAuthFailure(error, "E-mail ou senha inválidos.");
      }

      const usuario = await deps.findUserByAuthId(data.user.id);
      if (!usuario || !usuario.ativo) {
        throw new AppError({
          status: 401,
          code: "UNAUTHORIZED",
          message: "Usuário inativo ou sem cadastro ativo no SIGLab-UFS.",
        });
      }

      return {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        usuario: stripAuthUserId(usuario),
      };
    },

    async refresh(input: RefreshInput): Promise<AuthSessionResponse> {
      // Cliente isolado por requisição: elimina compartilhamento de `refreshingDeferred` entre usuários
      const anonClient = deps.createAnonClient();
      const { data, error } = await anonClient.auth.refreshSession({
        refresh_token: input.refreshToken,
      });

      if (error || !data.session || !data.user) {
        handleSupabaseAuthFailure(
          error,
          "Sessão expirada ou refreshToken inválido. Faça login novamente."
        );
      }

      const usuario = await deps.findUserByAuthId(data.user.id);
      if (!usuario || !usuario.ativo) {
        throw new AppError({
          status: 401,
          code: "UNAUTHORIZED",
          message: "Usuário inativo no SIGLab-UFS.",
        });
      }

      return {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        usuario: stripAuthUserId(usuario),
      };
    },

    async logout(accessToken?: string): Promise<void> {
      if (!accessToken) {
        return;
      }
      try {
        await deps.getAdminClient().auth.admin.signOut(accessToken, "local");
      } catch {
        // Logout no servidor é best-effort; o cliente também descarta o token localmente
      }
    },

    getDemoAccounts(): { accounts: DemoAccount[] } {
      return { accounts: DEMO_ACCOUNTS };
    },
  };
}

export const authService = createAuthService();
