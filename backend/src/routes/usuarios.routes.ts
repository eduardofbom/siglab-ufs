import { Router } from "express";
import { pool, withUserContext } from "../config/db";
import {
  authMiddleware,
  requireRoles,
} from "../middlewares/auth.middleware";
import { supabaseAdmin } from "../config/supabase";

const router = Router();

// Formato padronizado de erro de validação
function validationError(message: string) {
  return {
    error: message,
    code: "VALIDATION_ERROR",
    pgCode: null,
    constraint: null,
    detail: null,
  };
}

// GET /api/usuarios
router.get("/", authMiddleware, async (req, res, next) => {
  try {
    const { perfil, ativo, busca } = req.query;

    const conditions: string[] = [];
    const values: unknown[] = [];

    // Filtro por perfil
    if (perfil) {
      if (!["professor", "tecnico", "monitor"].includes(String(perfil))) {
        res.status(400).json(validationError("Perfil inválido."));
        return;
      }

      values.push(perfil);
      conditions.push(`perfil = $${values.length}`);
    }

    // Filtro por status
    if (ativo !== undefined) {
      if (ativo !== "true" && ativo !== "false") {
        res.status(400).json(
          validationError("O parâmetro ativo deve ser true ou false.")
        );
        return;
      }

      values.push(ativo === "true");
      conditions.push(`ativo = $${values.length}`);
    }

    // Busca por nome, matrícula ou e-mail
    if (busca) {
      values.push(`%${String(busca).trim()}%`);

      conditions.push(
        `(nome ILIKE $${values.length}
          OR matricula ILIKE $${values.length}
          OR email ILIKE $${values.length})`
      );
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const result = await pool.query(
      `SELECT id, nome, matricula, email, perfil, ativo, criado_em
       FROM public.usuarios
       ${where}
       ORDER BY id`,
      values
    );

    res.status(200).json({
      data: result.rows,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/usuarios
router.post(
  "/",
  authMiddleware,
  requireRoles(["tecnico"]),
  async (req, res, next) => {
    try {
      // Validar corpo da requisição
      if (
        !req.body ||
        typeof req.body !== "object" ||
        Array.isArray(req.body)
      ) {
        res.status(400).json(
          validationError("Corpo da requisição inválido.")
        );
        return;
      }

      const { nome, matricula, email, perfil, senhaInicial } = req.body;

      // Validar tipos
      if (
        typeof nome !== "string" ||
        typeof matricula !== "string" ||
        typeof email !== "string" ||
        typeof perfil !== "string" ||
        typeof senhaInicial !== "string"
      ) {
        res.status(400).json(
          validationError(
            "Todos os campos são obrigatórios e devem ser válidos."
          )
        );
        return;
      }

      // Normalizar dados
      const nomeLimpo = nome.trim();
      const matriculaLimpa = matricula.trim();
      const emailLimpo = email.trim().toLowerCase();

      // Validar valores
      if (
        nomeLimpo.length < 2 ||
        nomeLimpo.length > 100 ||
        matriculaLimpa.length < 3 ||
        matriculaLimpa.length > 20 ||
        emailLimpo.length > 120 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpo) ||
        senhaInicial.length < 6 ||
        !["professor", "tecnico", "monitor"].includes(perfil)
      ) {
        res.status(400).json(
          validationError("Os dados informados são inválidos.")
        );
        return;
      }

      // Criar usuário no Supabase Auth
      const { data: authData, error: authError } =
        await supabaseAdmin.auth.admin.createUser({
          email: emailLimpo,
          password: senhaInicial,
          email_confirm: true,
          user_metadata: {
            nome: nomeLimpo,
            matricula: matriculaLimpa,
            perfil,
          },
        });

      if (authError) {
        if (authError.code === "email_exists") {
          res.status(409).json({
            error: "Já existe um usuário cadastrado com este e-mail.",
            code: "DUPLICATE_RESOURCE",
            pgCode: null,
            constraint: null,
            detail: null,
          });
          return;
        }

        next(authError);
        return;
      }

      const authUserId = authData.user.id;

      // Inserir usuário no PostgreSQL
      try {
        const result = await withUserContext(
          req.user!.id,
          async (client) => {
            return client.query(
              `INSERT INTO public.usuarios
                (auth_user_id, nome, matricula, email, perfil)
               VALUES ($1, $2, $3, $4, $5)
               RETURNING id, nome, matricula, email, perfil, ativo, criado_em`,
              [
                authUserId,
                nomeLimpo,
                matriculaLimpa,
                emailLimpo,
                perfil,
              ]
            );
          }
        );

        res.status(201).json(result.rows[0]);
      } catch (error) {
        // Remover a conta do Auth se a inserção no PostgreSQL falhar
        const { error: deleteError } =
          await supabaseAdmin.auth.admin.deleteUser(authUserId);

        if (deleteError) {
          console.error(
            "[Supabase Auth] Não foi possível remover a conta após falha no banco:",
            deleteError
          );
        }

        throw error;
      }
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/usuarios/:id
router.patch(
  "/:id",
  authMiddleware,
  requireRoles(["tecnico"]),
  async (req, res, next) => {
    let authSync:
      | { authUserId: string; oldEmail: string }
      | undefined;

    try {
      // Validar corpo da requisição
      if (
        !req.body ||
        typeof req.body !== "object" ||
        Array.isArray(req.body)
      ) {
        res.status(400).json(
          validationError("Corpo da requisição inválido.")
        );
        return;
      }

      // Verificar se existe pelo menos um campo
      if (Object.keys(req.body).length === 0) {
        res.status(400).json(
          validationError("Informe pelo menos um campo para atualizar.")
        );
        return;
      }

      // Validar ID
      const id = Number(req.params.id);

      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json(
          validationError("ID de usuário inválido.")
        );
        return;
      }

      // Extrair campos
      const { nome, matricula, email, perfil, ativo } = req.body;

      const fields: string[] = [];
      const values: unknown[] = [];

      let emailAtualizado: string | undefined;

      // Atualizar nome
      if (nome !== undefined) {
        if (
          typeof nome !== "string" ||
          nome.trim().length < 2 ||
          nome.trim().length > 100
        ) {
          res.status(400).json(
            validationError("Nome deve ter entre 2 e 100 caracteres.")
          );
          return;
        }

        values.push(nome.trim());
        fields.push(`nome = $${values.length}`);
      }

      // Atualizar matrícula
      if (matricula !== undefined) {
        if (
          typeof matricula !== "string" ||
          matricula.trim().length < 3 ||
          matricula.trim().length > 20
        ) {
          res.status(400).json(
            validationError("Matrícula deve ter entre 3 e 20 caracteres.")
          );
          return;
        }

        values.push(matricula.trim());
        fields.push(`matricula = $${values.length}`);
      }

      // Atualizar e-mail
      if (email !== undefined) {
        if (
          typeof email !== "string" ||
          email.trim().length > 120 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
          res.status(400).json(
            validationError("E-mail inválido.")
          );
          return;
        }

        emailAtualizado = email.trim().toLowerCase();

        values.push(emailAtualizado);
        fields.push(`email = $${values.length}`);
      }

      // Atualizar perfil
      if (perfil !== undefined) {
        if (
          typeof perfil !== "string" ||
          !["professor", "tecnico", "monitor"].includes(perfil)
        ) {
          res.status(400).json(
            validationError("Perfil inválido.")
          );
          return;
        }

        values.push(perfil);
        fields.push(`perfil = $${values.length}`);
      }

      // Atualizar status
      if (ativo !== undefined) {
        if (typeof ativo !== "boolean") {
          res.status(400).json(
            validationError("O campo ativo deve ser booleano.")
          );
          return;
        }

        values.push(ativo);
        fields.push(`ativo = $${values.length}`);
      }

      // Verificar se algum campo válido foi informado
      if (fields.length === 0) {
        res.status(400).json(
          validationError("Nenhum campo válido foi informado.")
        );
        return;
      }

      fields.push("atualizado_em = NOW()");
      values.push(id);

      // Atualizar usuário no PostgreSQL
      const result = await withUserContext(
        req.user!.id,
        async (client) => {
          // Buscar usuário atual
          const current = await client.query(
            `SELECT auth_user_id, email
             FROM public.usuarios
             WHERE id = $1`,
            [id]
          );

          if (current.rowCount === 0) {
            return { kind: "not_found" as const };
          }

          const usuarioAtual = current.rows[0];

          // Sincronizar e-mail com Supabase Auth, se necessário
          if (
            emailAtualizado &&
            usuarioAtual.auth_user_id &&
            emailAtualizado !== usuarioAtual.email
          ) {
            const { error: authError } =
              await supabaseAdmin.auth.admin.updateUserById(
                usuarioAtual.auth_user_id,
                {
                  email: emailAtualizado,
                  email_confirm: true,
                }
              );

            if (authError) {
              return {
                kind: "auth_error" as const,
                error: authError,
              };
            }

            authSync = {
              authUserId: usuarioAtual.auth_user_id,
              oldEmail: usuarioAtual.email,
            };
          }

          // Atualizar PostgreSQL
          const updated = await client.query(
            `UPDATE public.usuarios
             SET ${fields.join(", ")}
             WHERE id = $${values.length}
             RETURNING id, nome, matricula, email, perfil, ativo, criado_em`,
            values
          );

          return {
            kind: "success" as const,
            usuario: updated.rows[0],
          };
        }
      );

      // Usuário não encontrado
      if (result.kind === "not_found") {
        res.status(404).json({
          error: "Usuário não encontrado.",
          code: "NOT_FOUND",
          pgCode: null,
          constraint: null,
          detail: null,
        });
        return;
      }

      // Erro na atualização do Supabase Auth
      if (result.kind === "auth_error") {
        if (
          result.error.code === "email_exists" ||
          result.error.code === "user_already_exists"
        ) {
          res.status(409).json({
            error: "Já existe um usuário cadastrado com este e-mail.",
            code: "DUPLICATE_RESOURCE",
            pgCode: null,
            constraint: null,
            detail: null,
          });
          return;
        }

        next(result.error);
        return;
      }

      // Sucesso
      res.status(200).json(result.usuario);
    } catch (error) {
      // Restaurar e-mail no Auth se a atualização no PostgreSQL falhar
      if (authSync) {
        const { error: rollbackError } =
          await supabaseAdmin.auth.admin.updateUserById(
            authSync.authUserId,
            {
              email: authSync.oldEmail,
              email_confirm: true,
            }
          );

        if (rollbackError) {
          console.error(
            "[Supabase Auth] Falha ao restaurar e-mail:",
            rollbackError
          );
        }
      }

      next(error);
    }
  }
);

export default router;