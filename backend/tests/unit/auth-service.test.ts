import { describe, expect, it, vi } from "vitest";
import type { createSupabaseAnonClient } from "../../src/config/supabase";
import { createAuthService } from "../../src/services/auth.service";
import type { AuthenticatedUsuario } from "../../src/types/api";
import { AppError } from "../../src/utils/app-error";

const tecnicoUser: AuthenticatedUsuario = {
  id: 1,
  auth_user_id: "uid-tecnico",
  nome: "Carlos Técnico",
  matricula: "TEC001",
  email: "tecnico@siglab.ufs.br",
  perfil: "tecnico",
  ativo: true,
  criado_em: "2026-12-01T10:00:00.000Z",
};

describe("authService (isolamento por requisição e tratamento de falhas)", () => {
  it("isola clientes anon por requisição em chamadas concorrentes de refresh (impede sequestro de sessão)", async () => {
    let clientInstances = 0;

    const service = createAuthService({
      createAnonClient: () => {
        clientInstances += 1;
        return {
          auth: {
            refreshSession: async ({ refresh_token }: { refresh_token: string }) => {
              await new Promise((resolve) => setTimeout(resolve, 25));
              if (refresh_token === "valid-tecnico-refresh") {
                return {
                  data: {
                    session: {
                      access_token: "new-tecnico-jwt",
                      refresh_token: "new-tecnico-refresh",
                    },
                    user: { id: "uid-tecnico" },
                  },
                  error: null,
                };
              }
              return {
                data: { session: null, user: null },
                error: { status: 400, message: "Invalid Refresh Token" },
              };
            },
          },
        } as unknown as ReturnType<typeof createSupabaseAnonClient>;
      },
      getAdminClient: vi.fn(),
      findUserByAuthId: async (uid) => (uid === "uid-tecnico" ? tecnicoUser : null),
    });

    const [validRes, attackerRes] = await Promise.allSettled([
      service.refresh({ refreshToken: "valid-tecnico-refresh" }),
      service.refresh({ refreshToken: "attacker-arbitrary-token" }),
    ]);

    expect(clientInstances).toBe(2);
    expect(validRes.status).toBe("fulfilled");
    if (validRes.status === "fulfilled") {
      expect(validRes.value.accessToken).toBe("new-tecnico-jwt");
      expect(validRes.value.usuario.perfil).toBe("tecnico");
    }

    expect(attackerRes.status).toBe("rejected");
    if (attackerRes.status === "rejected") {
      expect(attackerRes.reason).toBeInstanceOf(AppError);
      expect((attackerRes.reason as AppError).status).toBe(401);
    }
  });

  it("retorna 503 em erro 5xx transitório do Supabase Auth em vez de 401 falso", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const service = createAuthService({
      createAnonClient: () =>
        ({
          auth: {
            signInWithPassword: async () => ({
              data: { session: null, user: null },
              error: { status: 504, message: "Gateway Timeout" },
            }),
          },
        }) as unknown as ReturnType<typeof createSupabaseAnonClient>,
      getAdminClient: vi.fn(),
      findUserByAuthId: vi.fn(),
    });

    await expect(
      service.login({ email: "tecnico@siglab.ufs.br", password: "Siglab@2026" })
    ).rejects.toMatchObject({ status: 503, code: "INTERNAL_ERROR" });

    consoleSpy.mockRestore();
  });
});
