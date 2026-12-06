import { Router } from "express";
import { pool, withUserContext } from "../config/db";
import {
authMiddleware,
requireRoles,
} from "../middlewares/auth.middleware";
import type { TipoLaboratorio } from "../types/api";

const router = Router();

// Formato padronizado de erro
function validationError(message: string) {
return {
error: message,
code: "VALIDATION_ERROR",
pgCode: null,
constraint: null,
detail: null,
};
}

// GET /api/laboratorios
// Lista laboratórios com filtros opcionais
router.get("/", authMiddleware, async (req, res, next) => {
try {
const { ativo, tipo } = req.query;
const conditions: string[] = [];
const values: (boolean | TipoLaboratorio)[] = [];

// Filtro por situação
if (ativo !== undefined) {
  if (ativo !== "true" && ativo !== "false") {
    res.status(400).json(
      validationError("O filtro ativo deve ser true ou false.")
    );
    return;
  }

  values.push(ativo === "true");
  conditions.push(`ativo = $${values.length}`);
}

// Filtro por tipo
if (tipo !== undefined) {
  if (tipo !== "informatica" && tipo !== "hardware") {
    res.status(400).json(
      validationError("Tipo de laboratório inválido.")
    );
    return;
  }

  values.push(tipo as TipoLaboratorio);
  conditions.push(`tipo = $${values.length}`);
}

const where = conditions.length
  ? `WHERE ${conditions.join(" AND ")}`
  : "";

const result = await pool.query(
  `SELECT
    id,
    nome,
    capacidade,
    tipo,
    ativo,
    criado_em,
    atualizado_em
   FROM public.laboratorios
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

// GET /api/laboratorios/:id
// Busca um laboratório específico
router.get("/:id", authMiddleware, async (req, res, next) => {
try {
const id = Number(req.params.id);
if (!Number.isInteger(id) || id <= 0) {
  res.status(400).json(
    validationError("ID do laboratório inválido.")
  );
  return;
}

const result = await pool.query(
  `SELECT
    id,
    nome,
    capacidade,
    tipo,
    ativo,
    criado_em,
    atualizado_em
   FROM public.laboratorios
   WHERE id = $1`,
  [id]
);

if (result.rows.length === 0) {
  res.status(404).json({
    error: "Laboratório não encontrado.",
    code: "NOT_FOUND",
    pgCode: null,
    constraint: null,
    detail: null,
  });
  return;
}

res.status(200).json(result.rows[0]);
} catch (error) {
next(error);
}
});

// POST /api/laboratorios
// Cadastra um laboratório (somente técnico)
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
const { nome, capacidade, tipo, ativo } = req.body;

  // Validar nome
  if (
    typeof nome !== "string" ||
    nome.trim().length < 2 ||
    nome.trim().length > 50
  ) {
    res.status(400).json(
      validationError(
        "O nome deve possuir entre 2 e 50 caracteres."
      )
    );
    return;
  }

  // Validar capacidade
  if (
    !Number.isInteger(capacidade) ||
    capacidade < 1 ||
    capacidade > 200
  ) {
    res.status(400).json(
      validationError(
        "A capacidade deve ser um número inteiro entre 1 e 200."
      )
    );
    return;
  }

  // Validar tipo
  if (tipo !== "informatica" && tipo !== "hardware") {
    res.status(400).json(
      validationError(
        "O tipo deve ser informatica ou hardware."
      )
    );
    return;
  }

  // Validar situação, caso informada
  if (ativo !== undefined && typeof ativo !== "boolean") {
    res.status(400).json(
      validationError("O campo ativo deve ser booleano.")
    );
    return;
  }

  // Inserir laboratório com contexto do usuário
  const result = await withUserContext(
    req.user!.id,
    async (client) => {
      return client.query(
        `INSERT INTO public.laboratorios (
          nome,
          capacidade,
          tipo,
          ativo
        )
        VALUES ($1, $2, $3, COALESCE($4, TRUE))
        RETURNING
          id,
          nome,
          capacidade,
          tipo,
          ativo,
          criado_em,
          atualizado_em`,
        [
          nome.trim(),
          capacidade,
          tipo,
          ativo ?? null,
        ]
      );
    }
  );

  res.status(201).json(result.rows[0]);
} catch (error) {
  next(error);
}
}
);

// PATCH /api/laboratorios/:id
// Atualiza parcialmente um laboratório (somente técnico)
router.patch(
"/:id",
authMiddleware,
requireRoles(["tecnico"]),
async (req, res, next) => {
try {
// Validar ID
const id = Number(req.params.id);
 if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json(
      validationError("ID do laboratório inválido.")
    );
    return;
  }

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

  // Impedir atualização vazia
  if (Object.keys(req.body).length === 0) {
    res.status(400).json(
      validationError(
        "Informe pelo menos um campo para atualizar."
      )
    );
    return;
  }

  const { nome, capacidade, tipo, ativo } = req.body;

  const fields: string[] = [];
  const values: unknown[] = [];

  // Atualizar nome
  if (nome !== undefined) {
    if (
      typeof nome !== "string" ||
      nome.trim().length < 2 ||
      nome.trim().length > 50
    ) {
      res.status(400).json(
        validationError(
          "O nome deve possuir entre 2 e 50 caracteres."
        )
      );
      return;
    }

    values.push(nome.trim());
    fields.push(`nome = $${values.length}`);
  }

  // Atualizar capacidade
  if (capacidade !== undefined) {
    if (
      !Number.isInteger(capacidade) ||
      capacidade < 1 ||
      capacidade > 200
    ) {
      res.status(400).json(
        validationError(
          "A capacidade deve ser um número inteiro entre 1 e 200."
        )
      );
      return;
    }

    values.push(capacidade);
    fields.push(`capacidade = $${values.length}`);
  }

  // Atualizar tipo
  if (tipo !== undefined) {
    if (tipo !== "informatica" && tipo !== "hardware") {
      res.status(400).json(
        validationError("Tipo de laboratório inválido.")
      );
      return;
    }

    values.push(tipo);
    fields.push(`tipo = $${values.length}`);
  }

  // Atualizar situação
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

  // Verificar se existe algum campo válido
  if (fields.length === 0) {
    res.status(400).json(
      validationError(
        "Nenhum campo válido foi informado."
      )
    );
    return;
  }

  fields.push("atualizado_em = NOW()");
  values.push(id);

  // Atualizar com contexto do usuário
  const result = await withUserContext(
    req.user!.id,
    async (client) => {
      return client.query(
        `UPDATE public.laboratorios
         SET ${fields.join(", ")}
         WHERE id = $${values.length}
         RETURNING
           id,
           nome,
           capacidade,
           tipo,
           ativo,
           criado_em,
           atualizado_em`,
        values
      );
    }
  );

  if (result.rows.length === 0) {
    res.status(404).json({
      error: "Laboratório não encontrado.",
      code: "NOT_FOUND",
      pgCode: null,
      constraint: null,
      detail: null,
    });
    return;
  }

  res.status(200).json(result.rows[0]);
} catch (error) {
  next(error);
}
}
);

export default router;