import type { RequestHandler, Response } from "express";
import { pool } from "../config/db";
import { supabaseAuth } from "../config/supabase";
import type { PerfilUsuario, Usuario } from "../types/api";

// Resposta padrão para requisições não autenticadas.
function unauthorized(res: Response): void {
  res.status(401).json({
    error: "Autenticação necessária ou token inválido.",
    code: "UNAUTHORIZED",
    pgCode: null,
    constraint: null,
    detail: null,
  });
}

// Valida o JWT e identifica o usuário no PostgreSQL.
export const authMiddleware: RequestHandler = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // Verifica se o header Authorization foi enviado.
    if (!authHeader) {
      unauthorized(res);
      return;
    }

    // Extrai o token Bearer.
    const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);

    if (!tokenMatch) {
      unauthorized(res);
      return;
    }

    const token = tokenMatch[1];

    // Valida o token diretamente no Supabase Auth.
    const { data, error } = await supabaseAuth.auth.getUser(token);

    if (error || !data.user) {
      unauthorized(res);
      return;
    }

    // Busca o usuário correspondente no PostgreSQL.
    const result = await pool.query<Usuario>(
      `
        SELECT
          id,
          nome,
          matricula,
          email,
          perfil,
          ativo,
          criado_em
        FROM public.usuarios
        WHERE auth_user_id = $1
        LIMIT 1
      `,
      [data.user.id]
    );

    const usuario = result.rows[0];

    // Usuário inexistente ou inativo não pode acessar a API.
    if (!usuario || !usuario.ativo) {
      unauthorized(res);
      return;
    }

    // Disponibiliza o usuário autenticado para as rotas.
    req.user = usuario;

    next();
  } catch (error) {
    next(error);
  }
};

// Restringe o acesso de acordo com o perfil do usuário.
export function requireRoles(
  roles: PerfilUsuario[]
): RequestHandler {
  return (req, res, next) => {
    if (!req.user) {
      unauthorized(res);
      return;
    }

    if (!roles.includes(req.user.perfil)) {
      res.status(403).json({
        error: "Você não possui permissão para realizar esta operação.",
        code: "FORBIDDEN",
        pgCode: null,
        constraint: null,
        detail: null,
      });

      return;
    }

    next();
  };
}