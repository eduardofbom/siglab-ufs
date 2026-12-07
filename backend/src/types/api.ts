// Tipos sincronizados com docs/CONTRATO_API.md e docs/openapi.yaml (v1.1 — Sprint 2026-W49)

export type PerfilUsuario = "professor" | "tecnico" | "monitor";
export type TipoLaboratorio = "informatica" | "hardware";
export type StatusReserva = "pendente" | "confirmada" | "cancelada";
export type TipoEventoLog =
  | "criacao"
  | "mudanca_status"
  | "reagendamento"
  | "cancelamento";

export type ApiErrorCode =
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

export interface ApiErrorPayload {
  error: string;
  code: ApiErrorCode;
  pgCode?: string | null;
  constraint?: string | null;
  detail?: string | null;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface DemoAccount {
  label: string;
  perfil: PerfilUsuario;
  email: string;
  resumo: string;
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

export interface AuthenticatedUsuario extends Usuario {
  auth_user_id: string | null;
}

export interface AuthSessionResponse {
  accessToken: string;
  refreshToken: string;
  usuario: Usuario;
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

export interface DisponibilidadeLaboratorio {
  id: number;
  nome: string;
  tipo: TipoLaboratorio;
  capacidade: number;
  ativo: boolean;
  disponivel: boolean;
  motivo: string | null;
}

export interface DisponibilidadeResponse {
  inicio: string;
  fim: string;
  laboratorios: DisponibilidadeLaboratorio[];
}

export interface ReservaRecorrenteResponse {
  grupo_recorrencia_id: string;
  quantidade_criada: number;
  reservas: ReservaItem[];
}

export interface CancelarReservaResponse {
  canceladas: number;
  reservas: ReservaItem[];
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

export interface AnalyticsResumo {
  janela_dias: number;
  kpis: {
    taxa_ocupacao_media_pct: number;
    total_reservas_ativas: number;
    total_pendentes: number;
    taxa_cancelamento_pct: number;
    total_horas_reservadas: number;
  };
  ocupacao_por_laboratorio: Array<{
    laboratorio_id: number;
    laboratorio_nome: string;
    tipo: TipoLaboratorio;
    reservas_ativas: number;
    reservas_canceladas: number;
    horas_reservadas: number;
    taxa_ocupacao_pct: number;
    taxa_cancelamento_pct: number;
  }>;
  horarios_pico: Array<{
    dia_semana: number;
    dia_label: string;
    hora: number;
    total_reservas: number;
  }>;
  metricas_perfis: Array<{
    perfil: PerfilUsuario;
    total_reservas: number;
    horas_alocadas: number;
    taxa_cancelamento_pct: number;
  }>;
  ranking_usuarios: Array<{
    ranking: number;
    usuario_id: number;
    usuario_nome: string;
    perfil: PerfilUsuario;
    total_reservas: number;
    horas_alocadas: number;
    taxa_cancelamento_pct: number;
  }>;
}

export type XrayCategoria = "constraint" | "trigger" | "funcao" | "view";

export interface XrayMetadataItem {
  categoria: XrayCategoria;
  nome: string;
  tabela?: string | null;
  descricao: string;
  sql: string;
}

export interface SimulacaoConflitoResponse {
  bloqueadoPeloPostgres: boolean;
  sqlExecutado: string;
  pgCode: string;
  constraint: string;
  mensagemPostgres: string;
  detail: string | null;
  reservaBaseId: number | null;
  registrosAlterados: number;
}

export interface SimulacaoImutabilidadeResponse {
  bloqueadoPeloPostgres: boolean;
  sqlExecutado: string;
  pgCode: string;
  trigger: string;
  mensagemPostgres: string;
  registrosAlterados: number;
}

export interface SimulacaoRecorrenciaRollbackResponse {
  bloqueadoPeloPostgres: boolean;
  sqlExecutado: string;
  pgCode: string;
  constraint: string;
  semanasSolicitadas: number;
  semanaConflitante: number;
  mensagemPostgres: string;
  detail: string | null;
  reservasPersistidas: number;
}
