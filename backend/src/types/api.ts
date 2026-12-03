// Tipos sincronizados com docs/CONTRATO_API.md e docs/openapi.yaml

export type PerfilUsuario = "professor" | "tecnico" | "monitor";
export type TipoLaboratorio = "informatica" | "hardware";
export type StatusReserva = "pendente" | "confirmada" | "cancelada";
export type TipoEventoLog =
  | "criacao"
  | "mudanca_status"
  | "reagendamento"
  | "cancelamento";

export interface ApiErrorPayload {
  error: string;
  code:
    | "RESERVATION_CONFLICT"
    | "DUPLICATE_RESOURCE"
    | "CHECK_VIOLATION"
    | "FOREIGN_KEY_VIOLATION"
    | "BUSINESS_RULE_VIOLATION"
    | "UNAUTHORIZED"
    | "FORBIDDEN"
    | "NOT_FOUND"
    | "VALIDATION_ERROR"
    | "INTERNAL_ERROR";
  pgCode?: string | null;
  constraint?: string | null;
  detail?: string | null;
}

export interface Laboratorio {
  id: number;
  nome: string;
  capacidade: number;
  tipo: TipoLaboratorio;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
}

export interface Usuario {
  id: number;
  nome: string;
  matricula: string;
  email: string;
  perfil: PerfilUsuario;
  ativo: boolean;
  criado_em: string;
}

export interface ReservaItem {
  id: number;
  laboratorio_id: number;
  laboratorio_nome: string;
  laboratorio_tipo: TipoLaboratorio;
  usuario_id: number;
  usuario_nome: string;
  usuario_perfil: PerfilUsuario;
  grupo_recorrencia_id: string | null;
  inicio: string;
  fim: string;
  duracao_minutos: number;
  finalidade: string;
  status: StatusReserva;
  motivo_cancelamento: string | null;
  criado_em: string;
  atualizado_em: string;
}

export interface LogReservaItem {
  id: number;
  reserva_id: number;
  laboratorio_nome: string | null;
  acao: TipoEventoLog;
  status_anterior: StatusReserva | null;
  status_novo: StatusReserva;
  laboratorio_anterior_id: number | null;
  laboratorio_novo_id: number | null;
  periodo_anterior_inicio: string | null;
  periodo_anterior_fim: string | null;
  periodo_novo_inicio: string | null;
  periodo_novo_fim: string | null;
  alterado_por_nome: string | null;
  motivo: string | null;
  alterado_em: string;
}
