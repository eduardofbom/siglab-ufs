import {
  Activity,
  ArrowUpRight,
  CalendarCheck2,
  Clock,
  Database,
  Flame,
  Hourglass,
  Percent,
  RefreshCw,
  Trophy,
  XOctagon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PgErrorAlert } from "../components/ui/PgErrorAlert";
import { SkeletonBlock } from "../components/ui/Skeleton";
import { PerfilBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { analyticsApi } from "../services/api";
import type { AnalyticsResumo } from "../types/api";

const HEATMAP_DAYS = [
  { dow: 1, label: "Seg" },
  { dow: 2, label: "Ter" },
  { dow: 3, label: "Qua" },
  { dow: 4, label: "Qui" },
  { dow: 5, label: "Sex" },
  { dow: 6, label: "Sáb" },
];
const HEATMAP_HOURS = Array.from({ length: 15 }, (_, idx) => 7 + idx); // 07..21

const PERFIL_LABELS: Record<string, string> = {
  professor: "Professores",
  tecnico: "Técnicos",
  monitor: "Monitores",
};

function getHeatCellClasses(count: number, max: number): string {
  if (count <= 0 || max <= 0) {
    return "bg-slate-100 text-slate-400 dark:bg-slate-800/80 dark:text-slate-500";
  }
  const ratio = count / max;
  if (ratio <= 0.25) {
    return "bg-cyan-100 text-cyan-900 dark:bg-cyan-950/80 dark:text-cyan-200";
  }
  if (ratio <= 0.5) {
    return "bg-cyan-300/90 text-slate-900 dark:bg-cyan-800/90 dark:text-cyan-50";
  }
  if (ratio <= 0.75) {
    return "bg-[#0891B2] text-white dark:bg-[#0891B2] dark:text-white";
  }
  return "bg-[#0F3D73] text-white font-bold dark:bg-blue-500 dark:text-white";
}

export function DashboardPage() {
  const { usuario } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();

  const [data, setData] = useState<AnalyticsResumo | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [hoveredCell, setHoveredCell] = useState<{
    dia: string;
    hora: number;
    total: number;
  } | null>(null);

  const canReviewPending =
    usuario?.perfil === "tecnico" || usuario?.perfil === "professor";

  const loadAnalytics = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const resumo = await analyticsApi.resumo();
      setData(resumo);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(false);
  }, [loadAnalytics]);

  const heatmapMatrix = useMemo(() => {
    const map = new Map<string, number>();
    let maxVal = 0;
    if (data) {
      for (const cell of data.horarios_pico) {
        map.set(`${cell.dia_semana}-${cell.hora}`, cell.total_reservas);
        if (cell.total_reservas > maxVal) maxVal = cell.total_reservas;
      }
    }
    return { map, maxVal };
  }, [data]);

  const isDark = theme === "dark";
  const axisTickColor = isDark ? "#94a3b8" : "#475569";
  const gridStroke = isDark ? "#1e293b" : "#e2e8f0";
  const tooltipStyle = {
    backgroundColor: isDark ? "#0f172a" : "#ffffff",
    borderColor: isDark ? "#334155" : "#e2e8f0",
    color: isDark ? "#f8fafc" : "#0f172a",
    borderRadius: "12px",
    fontSize: "12px",
  };
  const tooltipItemStyle = {
    color: isDark ? "#e2e8f0" : "#0f172a",
  };
  const tooltipLabelStyle = {
    color: isDark ? "#f8fafc" : "#0f172a",
    fontWeight: 600,
    marginBottom: "2px",
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <SkeletonBlock key={idx} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <SkeletonBlock className="h-80 w-full rounded-xl" />
          <SkeletonBlock className="h-80 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho informativo + botão atualizar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-cyan-50/80 px-3.5 py-1.5 text-xs font-semibold text-cyan-900 dark:border-cyan-900/70 dark:bg-cyan-950/40 dark:text-cyan-200">
          <Database className="h-3.5 w-3.5 text-[#0891B2] dark:text-cyan-400" />
          Fonte: Views SQL PostgreSQL • Janela de {data?.janela_dias ?? 30} dias
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void loadAnalytics(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Atualizar dados
        </button>
      </div>

      {error ? <PgErrorAlert error={error} /> : null}

      {data && (
        <>
          {/* 5 Cards de KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Ocupação Média
                </span>
                <Percent className="h-4 w-4 text-[#0F3D73] dark:text-cyan-400" />
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
                {data.kpis.taxa_ocupacao_media_pct.toFixed(1)}%
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Base 15,25h/dia úteis (Seg–Sáb)
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Reservas Ativas
                </span>
                <CalendarCheck2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
                {data.kpis.total_reservas_ativas}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Confirmadas + pendentes na janela
              </p>
            </div>

            {/* KPI Acionável: Pendências de Aprovação */}
            <button
              type="button"
              disabled={!canReviewPending}
              onClick={() => navigate("/reservas?aba=pendentes")}
              className={`rounded-xl border p-4 text-left shadow-xs transition ${
                data.kpis.total_pendentes > 0
                  ? "border-amber-300 bg-amber-50/70 hover:bg-amber-50 dark:border-amber-800/80 dark:bg-amber-950/30 dark:hover:bg-amber-950/50"
                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              } ${canReviewPending ? "cursor-pointer" : "cursor-default"}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                  Pendências
                </span>
                {canReviewPending ? (
                  <ArrowUpRight className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                ) : (
                  <Hourglass className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                )}
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
                {data.kpis.total_pendentes}
              </p>
              <p className="mt-1 text-[11px] text-amber-800/80 dark:text-amber-300/80">
                {canReviewPending
                  ? "Clique para abrir fila de aprovação"
                  : "Solicitações de monitores"}
              </p>
            </button>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Taxa de Cancelamento
                </span>
                <XOctagon className="h-4 w-4 text-rose-500 dark:text-rose-400" />
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
                {data.kpis.taxa_cancelamento_pct.toFixed(1)}%
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Via <code className="font-mono">FILTER (WHERE ...)</code>
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Horas Reservadas
                </span>
                <Clock className="h-4 w-4 text-[#0891B2] dark:text-cyan-400" />
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
                {data.kpis.total_horas_reservadas.toFixed(1)}h
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Total alocado nos laboratórios
              </p>
            </div>
          </div>

          {/* Linha 2: Ocupação por Laboratório + Distribuição por Perfil */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Taxa de Ocupação (%) por Laboratório
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Clique em uma barra para abrir a Agenda filtrada daquele laboratório (<code className="font-mono">vw_ocupacao_laboratorios</code>).
                  </p>
                </div>
                <Activity className="h-4 w-4 text-[#0891B2]" />
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.ocupacao_por_laboratorio}
                    margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="laboratorio_nome"
                      tick={{ fill: axisTickColor, fontSize: 12 }}
                      axisLine={{ stroke: gridStroke }}
                      tickLine={false}
                    />
                    <YAxis
                      unit="%"
                      tick={{ fill: axisTickColor, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? "rgba(148, 163, 184, 0.12)" : "rgba(15, 61, 115, 0.06)" }}
                      contentStyle={tooltipStyle}
                      itemStyle={tooltipItemStyle}
                      labelStyle={tooltipLabelStyle}
                      formatter={(value, _name, item) => {
                        const row = item.payload as AnalyticsResumo["ocupacao_por_laboratorio"][number];
                        return [
                          `${Number(value).toFixed(1)}% (${row.horas_reservadas}h • ${row.reservas_ativas} ativas)`,
                          `Lab ${row.laboratorio_nome}`,
                        ];
                      }}
                    />
                    <Bar
                      dataKey="taxa_ocupacao_pct"
                      radius={[8, 8, 0, 0]}
                      cursor="pointer"
                      onClick={(barData) => {
                        const id = (barData as { laboratorio_id?: number }).laboratorio_id;
                        if (id) navigate(`/agenda?laboratorio_id=${id}`);
                      }}
                    >
                      {data.ocupacao_por_laboratorio.map((entry, idx) => (
                        <Cell
                          key={entry.laboratorio_id}
                          fill={
                            idx % 2 === 0
                              ? isDark
                                ? "#38bdf8"
                                : "#0F3D73"
                              : "#0891B2"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Métricas por Perfil */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Consumo por Perfil
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Consolidado via Window Function <code className="font-mono">SUM() OVER</code>
              </p>

              <div className="mt-4 h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.metricas_perfis.map((p) => ({
                      ...p,
                      label: PERFIL_LABELS[p.perfil] ?? p.perfil,
                    }))}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                    <XAxis
                      type="number"
                      unit="h"
                      tick={{ fill: axisTickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={80}
                      tick={{ fill: axisTickColor, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? "rgba(148, 163, 184, 0.12)" : "rgba(15, 61, 115, 0.06)" }}
                      contentStyle={tooltipStyle}
                      itemStyle={tooltipItemStyle}
                      labelStyle={tooltipLabelStyle}
                      formatter={(val) => [`${Number(val).toFixed(1)}h`, "Horas alocadas"]}
                    />
                    <Bar
                      dataKey="horas_alocadas"
                      fill={isDark ? "#22d3ee" : "#0891B2"}
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                {data.metricas_perfis.map((item) => (
                  <div
                    key={item.perfil}
                    className="flex items-center justify-between text-xs"
                  >
                    <PerfilBadge perfil={item.perfil} />
                    <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                      <strong>{item.total_reservas}</strong> res. •{" "}
                      <strong>{item.horas_alocadas.toFixed(1)}h</strong> •{" "}
                      {item.taxa_cancelamento_pct.toFixed(0)}% canc.
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Linha 3: Heatmap de Horários de Pico (Seg-Sáb x 07h-21h) */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                  <Flame className="h-4 w-4 text-[#0891B2]" />
                  Mapa de Calor de Horários de Pico (Seg–Sáb × 07h–21h)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Matriz 6×15 gerada sem lacunas por <code className="font-mono">generate_series</code> em <code className="font-mono">vw_horarios_pico</code>.
                </p>
              </div>

              {/* Tooltip dinâmico ou legenda */}
              <div className="flex flex-wrap items-center gap-3">
                {hoveredCell ? (
                  <span className="rounded-lg bg-[#0F3D73] px-3 py-1 font-mono-tabular text-xs font-semibold text-white dark:bg-cyan-600">
                    {hoveredCell.dia} • {String(hoveredCell.hora).padStart(2, "0")}h–
                    {String(hoveredCell.hora + 1).padStart(2, "0")}h:{" "}
                    {hoveredCell.total} reserva(s)
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Menor</span>
                    <span className="h-3.5 w-3.5 rounded-xs bg-slate-100 dark:bg-slate-800" />
                    <span className="h-3.5 w-3.5 rounded-xs bg-cyan-100 dark:bg-cyan-950" />
                    <span className="h-3.5 w-3.5 rounded-xs bg-cyan-300 dark:bg-cyan-800" />
                    <span className="h-3.5 w-3.5 rounded-xs bg-[#0891B2]" />
                    <span className="h-3.5 w-3.5 rounded-xs bg-[#0F3D73] dark:bg-blue-500" />
                    <span>Pico ({heatmapMatrix.maxVal})</span>
                  </div>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[620px]">
                <div
                  className="grid gap-1"
                  style={{ gridTemplateColumns: "44px repeat(15, minmax(30px, 1fr))" }}
                >
                  <div />
                  {HEATMAP_HOURS.map((h) => (
                    <div
                      key={h}
                      className="text-center font-mono-tabular text-[11px] font-semibold text-slate-500 dark:text-slate-400"
                    >
                      {String(h).padStart(2, "0")}h
                    </div>
                  ))}

                  {HEATMAP_DAYS.map((day) => (
                    <div key={day.dow} className="contents">
                      <div className="flex items-center text-xs font-bold text-slate-700 dark:text-slate-300">
                        {day.label}
                      </div>
                      {HEATMAP_HOURS.map((h) => {
                        const count = heatmapMatrix.map.get(`${day.dow}-${h}`) ?? 0;
                        const label = `${day.label} ${String(h).padStart(2, "0")}h–${String(
                          h + 1
                        ).padStart(2, "0")}h: ${count} reserva(s)`;
                        return (
                          <button
                            key={`${day.dow}-${h}`}
                            type="button"
                            aria-label={label}
                            onMouseEnter={() =>
                              setHoveredCell({ dia: day.label, hora: h, total: count })
                            }
                            onMouseLeave={() => setHoveredCell(null)}
                            onFocus={() =>
                              setHoveredCell({ dia: day.label, hora: h, total: count })
                            }
                            onBlur={() => setHoveredCell(null)}
                            title={label}
                            className={`flex h-9 items-center justify-center rounded-lg font-mono-tabular text-xs transition hover:scale-105 hover:ring-2 hover:ring-[#0F3D73]/40 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:ring-cyan-400/50 ${getHeatCellClasses(
                              count,
                              heatmapMatrix.maxVal
                            )}`}
                          >
                            {count > 0 ? count : "·"}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Linha 4: Ranking de Usuários (Window Function RANK() OVER) */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  Ranking de Usuários por Horas Alocadas
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Classificação calculada no SGBD via <code className="font-mono">RANK() OVER (ORDER BY horas_alocadas DESC)</code> em <code className="font-mono">vw_metricas_usuarios_perfis</code>.
                </p>
              </div>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Ranking de usuários"
              className="overflow-x-auto"
            >
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:bg-slate-950/70 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="px-4 py-3">Posição</th>
                    <th className="px-4 py-3">Usuário</th>
                    <th className="px-4 py-3">Perfil</th>
                    <th className="px-4 py-3 text-right">Reservas</th>
                    <th className="px-4 py-3 text-right">Horas Alocadas</th>
                    <th className="px-4 py-3 text-right">Cancelamento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.ranking_usuarios.map((user) => (
                    <tr
                      key={user.usuario_id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 font-mono-tabular font-bold text-[#0F3D73] dark:text-cyan-400">
                        #{user.ranking}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {user.usuario_nome}
                      </td>
                      <td className="px-4 py-3">
                        <PerfilBadge perfil={user.perfil} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                        {user.total_reservas}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular font-bold text-slate-900 dark:text-white">
                        {user.horas_alocadas.toFixed(1)}h
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                        {user.taxa_cancelamento_pct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
