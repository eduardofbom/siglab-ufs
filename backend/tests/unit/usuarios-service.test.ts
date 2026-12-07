import type { PoolClient } from "pg";
import { describe, expect, it, vi } from "vitest";
import {
  createUsuariosService,
  type UsuariosAuthAdminAdapter,
} from "../../src/services/usuarios.service";
import type { AuthenticatedUsuario } from "../../src/types/api";

const existingUser: AuthenticatedUsuario = {
  id: 5,
  auth_user_id: "uid-user-5",
  nome: "Profa. Mariana",
  matricula: "SIAPE500",
  email: "mariana@siglab.ufs.br",
  perfil: "professor",
  ativo: true,
  criado_em: "2026-12-01T10:00:00.000Z",
};

describe("usuariosService (compensação Auth, self-guard e sync reverso)", () => {
  it("executa compensação deleteUser e loga erro quando deleteUser retorna { error }", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const deleteUser = vi
      .fn()
      .mockResolvedValue({ error: { message: "Auth API error" } });
    const adminAuth: UsuariosAuthAdminAdapter = {
      createUser: vi.fn().mockResolvedValue({
        data: { user: { id: "uid-orphan" } },
        error: null,
      }),
      deleteUser,
      updateUserById: vi.fn(),
    };

    const service = createUsuariosService({
      getAdminAuth: () => adminAuth,
      repo: {
        findAll: vi.fn(),
        findById: vi.fn(),
        findByIdForUpdate: vi.fn(),
        create: vi
          .fn()
          .mockRejectedValue({ code: "23505", constraint: "usuarios_matricula_key" }),
        update: vi.fn(),
      },
      runTransaction: vi.fn(),
    });

    await expect(
      service.create({
        nome: "Novo",
        matricula: "DUP001",
        email: "novo@siglab.ufs.br",
        perfil: "monitor",
        senhaInicial: "Siglab@2026",
      })
    ).rejects.toMatchObject({ code: "23505" });

    expect(deleteUser).toHaveBeenCalledWith("uid-orphan");
    expect(consoleSpy).toHaveBeenCalledWith(
      "[SIGLab-UFS Auth] Falha na compensação deleteUser:",
      expect.objectContaining({ authUserId: "uid-orphan" })
    );

    consoleSpy.mockRestore();
  });

  it("bloqueia auto-desativação e auto-rebaixamento de perfil do próprio técnico", async () => {
    const service = createUsuariosService({
      getAdminAuth: vi.fn(),
      repo: {
        findAll: vi.fn(),
        findById: vi.fn(),
        findByIdForUpdate: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      runTransaction: vi.fn(),
    });

    await expect(service.update(1, { ativo: false }, 1)).rejects.toMatchObject({
      status: 422,
      code: "BUSINESS_RULE_VIOLATION",
    });

    await expect(service.update(1, { perfil: "monitor" }, 1)).rejects.toMatchObject({
      status: 422,
      code: "BUSINESS_RULE_VIOLATION",
    });
  });

  it("reverte alteração no Supabase Auth caso o UPDATE no PostgreSQL falhe", async () => {
    const updateUserById = vi.fn().mockResolvedValue({ error: null });
    const adminAuth: UsuariosAuthAdminAdapter = {
      createUser: vi.fn(),
      deleteUser: vi.fn(),
      updateUserById,
    };

    const service = createUsuariosService({
      getAdminAuth: () => adminAuth,
      repo: {
        findAll: vi.fn(),
        findById: vi.fn().mockResolvedValue(existingUser),
        findByIdForUpdate: vi.fn().mockResolvedValue(existingUser),
        create: vi.fn(),
        update: vi
          .fn()
          .mockRejectedValue({ code: "23505", constraint: "usuarios_email_key" }),
      },
      runTransaction: async (fn) => fn({} as PoolClient),
    });

    await expect(
      service.update(5, { email: "novo.email@siglab.ufs.br", ativo: false }, 1)
    ).rejects.toMatchObject({ code: "23505" });

    expect(updateUserById).toHaveBeenCalledTimes(2);
    expect(updateUserById).toHaveBeenNthCalledWith(1, "uid-user-5", {
      email: "novo.email@siglab.ufs.br",
      email_confirm: true,
      ban_duration: "876000h",
    });
    expect(updateUserById).toHaveBeenNthCalledWith(2, "uid-user-5", {
      email: "mariana@siglab.ufs.br",
      email_confirm: true,
      ban_duration: "none",
    });
  });
});
