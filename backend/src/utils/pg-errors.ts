import type { ApiErrorPayload } from "../types/api";

export interface PgDatabaseErrorLike {
  code?: string;
  message?: string;
  detail?: string;
  constraint?: string;
  table?: string;
}

export interface TranslatedPgError {
  status: number;
  payload: ApiErrorPayload;
}

export function isPgError(error: unknown): error is PgDatabaseErrorLike {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const maybe = error as PgDatabaseErrorLike;
  return typeof maybe.code === "string" && maybe.code.length === 5;
}

function getUniqueConstraintMessage(constraint?: string): string {
  switch (constraint) {
    case "laboratorios_nome_key":
      return "Já existe um laboratório cadastrado com este nome.";
    case "usuarios_matricula_key":
      return "Já existe um usuário cadastrado com esta matrícula.";
    case "usuarios_email_key":
      return "Já existe um usuário cadastrado com este e-mail.";
    case "usuarios_auth_user_id_key":
      return "Esta conta de autenticação já está vinculada a outro usuário.";
    default:
      return "Conflito de unicidade: já existe um registro com os dados informados.";
  }
}

function getCheckConstraintMessage(constraint?: string): string {
  switch (constraint) {
    case "chk_janela_funcionamento_ufs":
      return "Horário fora da janela oficial da UFS (segunda a sábado, das 07:00 às 22:15 no fuso America/Maceio).";
    case "chk_duracao_permitida":
      return "A duração da reserva deve ser de no mínimo 45 minutos e no máximo 3 horas.";
    case "chk_periodo_valido":
      return "O período informado é inválido (início deve ser anterior ao fim no intervalo [)).";
    case "chk_motivo_cancelamento_obrigatorio":
      return "O motivo do cancelamento é obrigatório e deve ter pelo menos 3 caracteres.";
    case "chk_laboratorio_capacidade_valida":
      return "A capacidade do laboratório deve ser entre 1 e 200 lugares.";
    case "chk_laboratorio_nome_valido":
      return "O nome do laboratório deve ter pelo menos 2 caracteres.";
    case "chk_usuario_nome_valido":
      return "O nome do usuário deve ter pelo menos 2 caracteres.";
    case "chk_usuario_matricula_valida":
      return "A matrícula deve ter pelo menos 3 caracteres.";
    case "chk_usuario_email_valido":
      return "O e-mail informado possui formato inválido.";
    case "chk_reserva_finalidade_valida":
      return "A finalidade da reserva deve ter pelo menos 3 caracteres.";
    default:
      return "Os dados violam uma regra de integridade (CHECK) do PostgreSQL.";
  }
}

export function translatePgError(error: unknown): TranslatedPgError | null {
  if (!isPgError(error)) {
    return null;
  }

  const pgCode = error.code ?? null;
  const constraint = error.constraint ?? null;
  const detail = error.detail ?? null;
  const rawMessage = error.message?.trim() ?? "";

  switch (pgCode) {
    case "23P01":
      return {
        status: 409,
        payload: {
          error: rawMessage.includes("Conflito de horário na semana")
            ? rawMessage
            : "Conflito de horário: já existe uma reserva ativa para este laboratório no período informado.",
          code: "RESERVATION_CONFLICT",
          pgCode,
          constraint: constraint ?? "excl_conflito_horario",
          detail,
        },
      };

    case "23505":
      return {
        status: 409,
        payload: {
          error: getUniqueConstraintMessage(constraint ?? undefined),
          code: "DUPLICATE_RESOURCE",
          pgCode,
          constraint,
          detail,
        },
      };

    case "23514":
      return {
        status: 400,
        payload: {
          error: getCheckConstraintMessage(constraint ?? undefined),
          code: "CHECK_VIOLATION",
          pgCode,
          constraint,
          detail,
        },
      };

    case "23503":
      return {
        status: 409,
        payload: {
          error:
            "Violação de integridade referencial: o registro referenciado não existe ou possui vínculos ativos.",
          code: "FOREIGN_KEY_VIOLATION",
          pgCode,
          constraint,
          detail,
        },
      };

    case "P0001":
      return {
        status: 422,
        payload: {
          error: rawMessage || "Operação rejeitada por regra de negócio no PostgreSQL.",
          code: "BUSINESS_RULE_VIOLATION",
          pgCode,
          constraint,
          detail,
        },
      };

    case "42501":
      return {
        status: 403,
        payload: {
          error: "Permissão negada pelo PostgreSQL (política RLS ou privilégios insuficientes).",
          code: "FORBIDDEN",
          pgCode,
          constraint,
          detail,
        },
      };

    case "22P02":
    case "22007":
    case "22008":
      return {
        status: 400,
        payload: {
          error: "Formato de data ou parâmetro inválido enviado ao banco de dados.",
          code: "VALIDATION_ERROR",
          pgCode,
          constraint,
          detail,
        },
      };

    default:
      return null;
  }
}
