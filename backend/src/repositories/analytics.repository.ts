import { query } from "../config/db";
import type { PerfilUsuario, TipoLaboratorio } from "../types/api";

export interface OcupacaoLaboratorioViewRow {
  laboratorio_id: number;
  laboratorio_nome: string;
  tipo: TipoLaboratorio;
  capacidade: number;
  ativo: boolean;
  reservas_ativas: number;
  reservas_pendentes: number;
  reservas_canceladas: number;
  horas_reservadas: string | number;
  taxa_ocupacao_pct: string | number;
  taxa_cancelamento_pct: string | number;
}

export interface HorarioPicoViewRow {
  dia_semana: number;
  dia_label: string;
  hora: number;
  total_reservas: number;
}

export interface MetricaUsuarioPerfilViewRow {
  ranking: number;
  usuario_id: number;
  usuario_nome: string;
  perfil: PerfilUsuario;
  total_reservas: number;
  reservas_ativas: number;
  reservas_canceladas: number;
  horas_alocadas: string | number;
  horas_totais_perfil: string | number;
  taxa_cancelamento_pct: string | number;
}

export const analyticsRepository = {
  async getOcupacaoLaboratorios(): Promise<OcupacaoLaboratorioViewRow[]> {
    const result = await query<OcupacaoLaboratorioViewRow>(
      `SELECT * FROM public.vw_ocupacao_laboratorios`
    );
    return result.rows;
  },

  async getHorariosPico(): Promise<HorarioPicoViewRow[]> {
    const result = await query<HorarioPicoViewRow>(
      `SELECT dia_semana, dia_label, hora, total_reservas
       FROM public.vw_horarios_pico
       ORDER BY dia_semana ASC, hora ASC`
    );
    return result.rows;
  },

  async getMetricasUsuariosPerfis(): Promise<MetricaUsuarioPerfilViewRow[]> {
    const result = await query<MetricaUsuarioPerfilViewRow>(
      `SELECT *
       FROM public.vw_metricas_usuarios_perfis
       ORDER BY ranking ASC, usuario_nome ASC`
    );
    return result.rows;
  },
};
