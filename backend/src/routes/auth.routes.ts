import { Router } from "express";
import { pool } from "../config/db";
import { supabaseAdmin, supabaseAuth } from "../config/supabase";
import { authMiddleware } from "../middlewares/auth.middleware";
import type { Usuario } from "../types/api";

const router = Router();

// POST /api/auth/login
router.post("/login", async (req, res, next) => {
  try {
    // Valida o corpo antes de acessar suas propriedades.
    if (
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body)
    ) {
      res.status(400).json({
        error: "Corpo da requisição inválido.",
        code: "VALIDATION_ERROR",
        pgCode: null,
        constraint: null,
        detail: null,
      });
      return;
    }

    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== "string" ||
      password.length === 0
    ) {
      res.status(400).json({
        error: "Informe um e-mail válido e uma senha.",
        code: "VALIDATION_ERROR",
        pgCode: null,
        constraint: null,
        detail: null,
      });
      return;
    }

    // Autentica as credenciais no Supabase.
    const { data, error } = await supabaseAuth.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error || !data.user || !data.session) {
      res.status(401).json({
        error: "Credenciais inválidas ou usuário inativo.",
        code: "UNAUTHORIZED",
        pgCode: null,
        constraint: null,
        detail: null,
      });
      return;
    }

    // Busca o cadastro correspondente no PostgreSQL.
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

    if (!usuario || !usuario.ativo) {
      res.status(401).json({
        error: "Credenciais inválidas ou usuário inativo.",
        code: "UNAUTHORIZED",
        pgCode: null,
        constraint: null,
        detail: null,
      });
      return;
    }

    res.status(200).json({
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        matricula: usuario.matricula,
        email: usuario.email,
        perfil: usuario.perfil,
        ativo: usuario.ativo,
      },
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/me
router.get("/me", authMiddleware, (req, res) => {
  res.status(200).json({
    usuario: req.user,
  });
});

// POST /api/auth/logout
router.post("/logout", authMiddleware, async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;
    const tokenMatch = authorization?.match(/^Bearer\s+(.+)$/i);

    // O authMiddleware já validou o token; esta checagem mantém a rota defensiva.
    if (!tokenMatch) {
      res.status(401).json({
        error: "Autenticação necessária ou token inválido.",
        code: "UNAUTHORIZED",
        pgCode: null,
        constraint: null,
        detail: null,
      });
      return;
    }

    const { error } = await supabaseAdmin.auth.admin.signOut(
      tokenMatch[1],
      "local"
    );

    if (error) {
      next(error);
      return;
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

// GET /api/auth/demo-accounts
router.get("/demo-accounts", (_req, res) => {
  res.status(200).json({
    accounts: [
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
        resumo: "Reservas auto-confirmadas e aprova monitores",
      },
      {
        label: "Monitor",
        perfil: "monitor",
        email: "monitor@siglab.ufs.br",
        resumo: "Reservas entram como pendentes de aprovação",
      },
    ],
  });
});

export default router;