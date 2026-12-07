import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import {
  createAuthenticateMiddleware,
  requireRoles,
} from "../../src/middlewares/auth.middleware";
import type { AuthenticatedUsuario } from "../../src/types/api";
import { AppError } from "../../src/utils/app-error";

const mockMonitor: AuthenticatedUsuario = {
  id: 3,
  auth_user_id: "uuid-monitor",
  nome: "Monitor Teste",
  matricula: "20240001",
  email: "monitor@siglab.ufs.br",
  perfil: "monitor",
  ativo: true,
  criado_em: "2026-12-01T10:00:00.000Z",
};

describe("auth.middleware & requireRoles", () => {
  it("retorna 401 quando cabeçalho Authorization Bearer está ausente", async () => {
    const middleware = createAuthenticateMiddleware({
      verifyToken: vi.fn(),
      findUserByAuthId: vi.fn(),
    });
    const req = { headers: {} } as Request;
    const next = vi.fn() as unknown as NextFunction;

    await middleware(req, {} as Response, next);

    const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).status).toBe(401);
  });

  it("retorna 401 quando usuário está inativo no banco", async () => {
    const middleware = createAuthenticateMiddleware({
      verifyToken: vi.fn().mockResolvedValue({ authUserId: "uuid-monitor" }),
      findUserByAuthId: vi.fn().mockResolvedValue({ ...mockMonitor, ativo: false }),
    });
    const req = { headers: { authorization: "Bearer valid-jwt" } } as Request;
    const next = vi.fn() as unknown as NextFunction;

    await middleware(req, {} as Response, next);

    const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).status).toBe(401);
  });

  it("anexa req.usuario e prossegue quando token e usuário são válidos", async () => {
    const middleware = createAuthenticateMiddleware({
      verifyToken: vi.fn().mockResolvedValue({ authUserId: "uuid-monitor" }),
      findUserByAuthId: vi.fn().mockResolvedValue(mockMonitor),
    });
    const req = { headers: { authorization: "Bearer valid-jwt" } } as Request;
    const next = vi.fn() as unknown as NextFunction;

    await middleware(req, {} as Response, next);

    expect(req.usuario).toEqual(mockMonitor);
    expect(req.accessToken).toBe("valid-jwt");
    expect(next).toHaveBeenCalledWith();
  });

  it("bloqueia perfil não autorizado com 403 FORBIDDEN", () => {
    const guard = requireRoles("tecnico", "professor");
    const req = { usuario: mockMonitor } as Request;
    const next = vi.fn() as unknown as NextFunction;

    guard(req, {} as Response, next);

    const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).status).toBe(403);
    expect((err as AppError).code).toBe("FORBIDDEN");
  });
});
