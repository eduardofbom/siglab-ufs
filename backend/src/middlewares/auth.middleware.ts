import type { NextFunction, Request, Response } from "express";
import { getSupabaseVerifierClient } from "../config/supabase";
import { usuariosRepository } from "../repositories/usuarios.repository";
import type { AuthenticatedUsuario, PerfilUsuario } from "../types/api";
import { AppError } from "../utils/app-error";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuario?: AuthenticatedUsuario;
      accessToken?: string;
    }
  }
}

export interface AuthDependencies {
  verifyToken: (token: string) => Promise<{ authUserId: string } | null>;
  findUserByAuthId: (authUserId: string) => Promise<AuthenticatedUsuario | null>;
}

const defaultAuthDeps: AuthDependencies = {
  async verifyToken(token: string) {
    const { data, error } = await getSupabaseVerifierClient().auth.getUser(token);
    if (error || !data.user) {
      return null;
    }
    return { authUserId: data.user.id };
  },
  findUserByAuthId(authUserId: string) {
    return usuariosRepository.findByAuthUserId(authUserId);
  },
};

export function createAuthenticateMiddleware(deps: AuthDependencies = defaultAuthDeps) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new AppError({
          status: 401,
          code: "UNAUTHORIZED",
          message: "Token de autenticação Bearer ausente ou malformado.",
        });
      }

      const token = authHeader.slice("Bearer ".length).trim();
      if (!token) {
        throw new AppError({
          status: 401,
          code: "UNAUTHORIZED",
          message: "Token de autenticação vazio.",
        });
      }

      const verified = await deps.verifyToken(token);
      if (!verified) {
        throw new AppError({
          status: 401,
          code: "UNAUTHORIZED",
          message: "Token inválido ou expirado. Faça login novamente.",
        });
      }

      const usuario = await deps.findUserByAuthId(verified.authUserId);
      if (!usuario || !usuario.ativo) {
        throw new AppError({
          status: 401,
          code: "UNAUTHORIZED",
          message: "Usuário inativo ou não vinculado ao SIGLab-UFS.",
        });
      }

      req.usuario = usuario;
      req.accessToken = token;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const authenticate = createAuthenticateMiddleware();

export function requireRoles(...allowedRoles: PerfilUsuario[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.usuario) {
      next(
        new AppError({
          status: 401,
          code: "UNAUTHORIZED",
          message: "Autenticação necessária para acessar este recurso.",
        })
      );
      return;
    }

    if (!allowedRoles.includes(req.usuario.perfil)) {
      next(
        new AppError({
          status: 403,
          code: "FORBIDDEN",
          message: `Acesso restrito aos perfis: ${allowedRoles.join(", ")}.`,
        })
      );
      return;
    }

    next();
  };
}
