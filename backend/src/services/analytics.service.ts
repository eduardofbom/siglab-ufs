import { analyticsRepository } from "../repositories/analytics.repository";
import type { AnalyticsResumo, PerfilUsuario } from "../types/api";

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

const PERFIS_ORDEM: PerfilUsuario[] = ["professor", "tecnico", "monitor"];

export const analyticsService = {
  async getResumo(): Promise<AnalyticsResumo> {
    const [ocupacaoRows, picoRows, usuariosRows] = await Promise.all([
      analyticsRepository.getOcupacaoLaboratorios(),
      analyticsRepository.getHorariosPico(),
      analyticsRepository.getMetricasUsuariosPerfis(),
    ]);

    const ocupacaoPorLaboratorio = ocupacaoRows.map((row) => ({
      laboratorio_id: Number(row.laboratorio_id),
      laboratorio_nome: row.laboratorio_nome,
      tipo: row.tipo,
      reservas_ativas: Number(row.reservas_ativas),
      reservas_canceladas: Number(row.reservas_canceladas),
      horas_reservadas: round2(Number(row.horas_reservadas)),
      taxa_ocupacao_pct: round2(Number(row.taxa_ocupacao_pct)),
      taxa_cancelamento_pct: round2(Number(row.taxa_cancelamento_pct)),
    }));

    const totalReservasAtivas = ocupacaoRows.reduce(
      (sum, row) => sum + Number(row.reservas_ativas),
      0
    );
    const totalPendentes = ocupacaoRows.reduce(
      (sum, row) => sum + Number(row.reservas_pendentes),
      0
    );
    const totalCanceladas = ocupacaoRows.reduce(
      (sum, row) => sum + Number(row.reservas_canceladas),
      0
    );
    const totalHorasReservadas = round2(
      ocupacaoRows.reduce((sum, row) => sum + Number(row.horas_reservadas), 0)
    );

    const activeLabs = ocupacaoRows.filter((row) => Boolean(row.ativo));
    const labsForAverage = activeLabs.length > 0 ? activeLabs : ocupacaoRows;
    const taxaOcupacaoMediaPct =
      labsForAverage.length > 0
        ? round2(
            labsForAverage.reduce(
              (sum, row) => sum + Number(row.taxa_ocupacao_pct),
              0
            ) / labsForAverage.length
          )
        : 0;

    const totalGeral = totalReservasAtivas + totalCanceladas;
    const taxaCancelamentoPct =
      totalGeral > 0 ? round2((totalCanceladas / totalGeral) * 100) : 0;

    const perfisMap = new Map<
      PerfilUsuario,
      { total: number; canceladas: number; horas: number }
    >();
    for (const perfil of PERFIS_ORDEM) {
      perfisMap.set(perfil, { total: 0, canceladas: 0, horas: 0 });
    }

    for (const row of usuariosRows) {
      const current = perfisMap.get(row.perfil) ?? {
        total: 0,
        canceladas: 0,
        horas: 0,
      };
      current.total += Number(row.total_reservas);
      current.canceladas += Number(row.reservas_canceladas);
      current.horas += Number(row.horas_alocadas);
      perfisMap.set(row.perfil, current);
    }

    const metricasPerfis = PERFIS_ORDEM.map((perfil) => {
      const stats = perfisMap.get(perfil) ?? { total: 0, canceladas: 0, horas: 0 };
      return {
        perfil,
        total_reservas: stats.total,
        horas_alocadas: round2(stats.horas),
        taxa_cancelamento_pct:
          stats.total > 0 ? round2((stats.canceladas / stats.total) * 100) : 0,
      };
    });

    const rankingUsuarios = usuariosRows.map((row) => ({
      ranking: Number(row.ranking),
      usuario_id: Number(row.usuario_id),
      usuario_nome: row.usuario_nome,
      perfil: row.perfil,
      total_reservas: Number(row.total_reservas),
      horas_alocadas: round2(Number(row.horas_alocadas)),
      taxa_cancelamento_pct: round2(Number(row.taxa_cancelamento_pct)),
    }));

    const horariosPico = picoRows.map((row) => ({
      dia_semana: Number(row.dia_semana),
      dia_label: row.dia_label,
      hora: Number(row.hora),
      total_reservas: Number(row.total_reservas),
    }));

    return {
      janela_dias: 30,
      kpis: {
        taxa_ocupacao_media_pct: taxaOcupacaoMediaPct,
        total_reservas_ativas: totalReservasAtivas,
        total_pendentes: totalPendentes,
        taxa_cancelamento_pct: taxaCancelamentoPct,
        total_horas_reservadas: totalHorasReservadas,
      },
      ocupacao_por_laboratorio: ocupacaoPorLaboratorio,
      horarios_pico: horariosPico,
      metricas_perfis: metricasPerfis,
      ranking_usuarios: rankingUsuarios,
    };
  },
};
