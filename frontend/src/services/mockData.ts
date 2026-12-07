import type {
  AnalyticsResumo,
  DemoAccount,
  DisponibilidadeResponse,
  Laboratorio,
  LogReservaItem,
  ReservaItem,
  Usuario,
  XrayMetadataItem,
} from "../types/api";

export const mockDemoAccounts: DemoAccount[] = [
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
    resumo: "Reservas auto-confirmadas e aprova pendências de monitores",
  },
  {
    label: "Monitor",
    perfil: "monitor",
    email: "monitor@siglab.ufs.br",
    resumo: "Reservas entram como pendentes aguardando aprovação",
  },
];

export const mockLaboratorios: Laboratorio[] = [
  { id: 1, nome: "D1", capacidade: 30, tipo: "informatica", ativo: true, criado_em: "2026-12-01T10:00:00-03:00", atualizado_em: "2026-12-01T10:00:00-03:00" },
  { id: 2, nome: "D2", capacidade: 30, tipo: "informatica", ativo: true, criado_em: "2026-12-01T10:00:00-03:00", atualizado_em: "2026-12-01T10:00:00-03:00" },
  { id: 3, nome: "D3", capacidade: 30, tipo: "informatica", ativo: true, criado_em: "2026-12-01T10:00:00-03:00", atualizado_em: "2026-12-01T10:00:00-03:00" },
  { id: 4, nome: "Hardware", capacidade: 20, tipo: "hardware", ativo: true, criado_em: "2026-12-01T10:00:00-03:00", atualizado_em: "2026-12-01T10:00:00-03:00" },
];

export const mockUsuarios: Usuario[] = [
  { id: 1, nome: "Carlos Henrique Silva", matricula: "TEC2024001", email: "tecnico@siglab.ufs.br", perfil: "tecnico", ativo: true, criado_em: "2026-12-01T10:00:00-03:00" },
  { id: 2, nome: "Profa. Ana Beatriz Santos", matricula: "SIAPE102938", email: "professor@siglab.ufs.br", perfil: "professor", ativo: true, criado_em: "2026-12-01T10:00:00-03:00" },
  { id: 3, nome: "Lucas Oliveira Costa", matricula: "202300014512", email: "monitor@siglab.ufs.br", perfil: "monitor", ativo: true, criado_em: "2026-12-01T10:00:00-03:00" },
];

export const mockReservas: ReservaItem[] = [
  {
    id: 1,
    laboratorio_id: 1,
    laboratorio_nome: "D1",
    laboratorio_tipo: "informatica",
    usuario_id: 2,
    usuario_nome: "Profa. Ana Beatriz Santos",
    usuario_perfil: "professor",
    grupo_recorrencia_id: "11111111-1111-4111-8111-111111111111",
    inicio: "2026-12-07T08:00:00-03:00",
    fim: "2026-12-07T10:00:00-03:00",
    duracao_minutos: 120,
    finalidade: "Disciplina: Engenharia de Dados (Turma T01)",
    status: "confirmada",
    motivo_cancelamento: null,
    criado_em: "2026-12-02T10:00:00-03:00",
    atualizado_em: "2026-12-02T10:00:00-03:00",
  },
  {
    id: 2,
    laboratorio_id: 3,
    laboratorio_nome: "D3",
    laboratorio_tipo: "informatica",
    usuario_id: 3,
    usuario_nome: "Lucas Oliveira Costa",
    usuario_perfil: "monitor",
    grupo_recorrencia_id: null,
    inicio: "2026-12-08T15:00:00-03:00",
    fim: "2026-12-08T17:00:00-03:00",
    duracao_minutos: 120,
    finalidade: "Monitoria Especial — Triggers e Views PostgreSQL",
    status: "pendente",
    motivo_cancelamento: null,
    criado_em: "2026-12-02T14:00:00-03:00",
    atualizado_em: "2026-12-02T14:00:00-03:00",
  },
];

export const mockDisponibilidade: DisponibilidadeResponse = {
  inicio: "2026-12-07T08:00:00-03:00",
  fim: "2026-12-07T10:00:00-03:00",
  laboratorios: [
    { id: 1, nome: "D1", tipo: "informatica", capacidade: 30, ativo: true, disponivel: false, motivo: "Conflito com reserva #1 (08:00–10:00)" },
    { id: 2, nome: "D2", tipo: "informatica", capacidade: 30, ativo: true, disponivel: true, motivo: null },
    { id: 3, nome: "D3", tipo: "informatica", capacidade: 30, ativo: true, disponivel: true, motivo: null },
    { id: 4, nome: "Hardware", tipo: "hardware", capacidade: 20, ativo: true, disponivel: true, motivo: null },
  ],
};

export const mockAuditoria: LogReservaItem[] = [
  {
    id: 1,
    reserva_id: 1,
    laboratorio_nome: "D1",
    acao: "criacao",
    status_anterior: null,
    status_novo: "confirmada",
    laboratorio_anterior_id: null,
    laboratorio_novo_id: 1,
    periodo_anterior_inicio: null,
    periodo_anterior_fim: null,
    periodo_novo_inicio: "2026-12-07T08:00:00-03:00",
    periodo_novo_fim: "2026-12-07T10:00:00-03:00",
    alterado_por_nome: "Profa. Ana Beatriz Santos",
    motivo: null,
    alterado_em: "2026-12-02T10:00:00-03:00",
  },
];

export const mockAnalyticsResumo: AnalyticsResumo = {
  janela_dias: 30,
  kpis: {
    taxa_ocupacao_media_pct: 28.4,
    total_reservas_ativas: 44,
    total_pendentes: 3,
    taxa_cancelamento_pct: 6.4,
    total_horas_reservadas: 94.5,
  },
  ocupacao_por_laboratorio: [
    { laboratorio_id: 1, laboratorio_nome: "D1", tipo: "informatica", reservas_ativas: 16, reservas_canceladas: 0, horas_reservadas: 36.0, taxa_ocupacao_pct: 38.2, taxa_cancelamento_pct: 0 },
    { laboratorio_id: 2, laboratorio_nome: "D2", tipo: "informatica", reservas_ativas: 12, reservas_canceladas: 1, horas_reservadas: 24.0, taxa_ocupacao_pct: 26.5, taxa_cancelamento_pct: 7.7 },
    { laboratorio_id: 3, laboratorio_nome: "D3", tipo: "informatica", reservas_ativas: 9, reservas_canceladas: 1, horas_reservadas: 19.5, taxa_ocupacao_pct: 22.1, taxa_cancelamento_pct: 10.0 },
    { laboratorio_id: 4, laboratorio_nome: "Hardware", tipo: "hardware", reservas_ativas: 7, reservas_canceladas: 1, horas_reservadas: 15.0, taxa_ocupacao_pct: 17.8, taxa_cancelamento_pct: 12.5 },
  ],
  horarios_pico: [
    { dia_semana: 1, dia_label: "Seg", hora: 8, total_reservas: 5 },
    { dia_semana: 1, dia_label: "Seg", hora: 14, total_reservas: 4 },
    { dia_semana: 3, dia_label: "Qua", hora: 15, total_reservas: 6 },
    { dia_semana: 4, dia_label: "Qui", hora: 19, total_reservas: 5 },
  ],
  metricas_perfis: [
    { perfil: "professor", total_reservas: 29, horas_alocadas: 62.5, taxa_cancelamento_pct: 3.4 },
    { perfil: "monitor", total_reservas: 12, horas_alocadas: 20.0, taxa_cancelamento_pct: 16.7 },
    { perfil: "tecnico", total_reservas: 6, horas_alocadas: 12.0, taxa_cancelamento_pct: 0 },
  ],
  ranking_usuarios: [
    { ranking: 1, usuario_id: 2, usuario_nome: "Profa. Ana Beatriz Santos", perfil: "professor", total_reservas: 14, horas_alocadas: 30.0, taxa_cancelamento_pct: 0 },
    { ranking: 2, usuario_id: 3, usuario_nome: "Lucas Oliveira Costa", perfil: "monitor", total_reservas: 6, horas_alocadas: 12.0, taxa_cancelamento_pct: 0 },
  ],
};

export const mockXrayMetadata: XrayMetadataItem[] = [
  {
    categoria: "constraint",
    nome: "excl_conflito_horario",
    tabela: "reservas",
    descricao: "Bloqueio nativo anti-conflito usando btree_gist + TSTZRANGE [).",
    sql: "ALTER TABLE public.reservas ADD CONSTRAINT excl_conflito_horario EXCLUDE USING gist (laboratorio_id WITH =, periodo WITH &&) WHERE ((status <> 'cancelada'::status_reserva));",
  },
];
