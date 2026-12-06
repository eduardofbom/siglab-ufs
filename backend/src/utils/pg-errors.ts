import type { DatabaseError } from "pg";

interface PgErrorMapping {
  status: number;
  code: string;
  message: string;
}

const PG_ERROR_MAP: Record<string, PgErrorMapping> = {
  "23P01": {
    status: 409,
    code: "RESERVATION_CONFLICT",
    message: "Conflito de horário: já existe uma reserva ativa para este laboratório no período informado.",
  },
  "23505": {
    status: 409,
    code: "DUPLICATE_RESOURCE",
    message: "Já existe um registro com esses dados.",
  },
  "23514": {
    status: 400,
    code: "CHECK_VIOLATION",
    message: "Os dados informados violam uma regra de validação.",
  },
  "23503": {
    status: 409,
    code: "FOREIGN_KEY_VIOLATION",
    message: "Não foi possível realizar a operação devido a um relacionamento existente.",
  },
  P0001: {
    status: 422,
    code: "BUSINESS_RULE_VIOLATION",
    message: "A operação viola uma regra de negócio.",
  },
  "42501": {
    status: 403,
    code: "FORBIDDEN",
    message: "Você não possui permissão para realizar esta operação.",
  },
};

export function mapPgError(error: DatabaseError) {
  if (!error.code) {
    return null;
  }

  const mapping = PG_ERROR_MAP[error.code];

  if (!mapping) {
    return null;
  }

  return {
    status: mapping.status,
    body: {
      error: mapping.message,
      code: mapping.code,
      pgCode: error.code,
      constraint: error.constraint ?? null,
      detail: error.detail ?? null,
    },
  };
}