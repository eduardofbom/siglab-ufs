import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Plus,
  Repeat,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { DisponibilidadePanel } from "../components/agenda/DisponibilidadePanel";
import {
  NovaReservaModal,
  type NovaReservaPreset,
} from "../components/agenda/NovaReservaModal";
import {
  AprovarReservaModal,
  CancelarReservaModal,
  ReagendarReservaModal,
} from "../components/agenda/ReservaActionModals";
import { ReservaDetailDrawer } from "../components/agenda/ReservaDetailDrawer";
import { AuditoriaDrawer } from "../components/auditoria/AuditoriaDrawer";
import { PgErrorAlert } from "../components/ui/PgErrorAlert";
import { SkeletonBlock } from "../components/ui/Skeleton";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { laboratoriosApi, reservasApi } from "../services/api";
import type { Laboratorio, ReservaItem } from "../types/api";
import {
  AGENDA_HOURS,
  addDaysToDateStr,
  addMinutesToTimeStr,
  buildMaceioIso,
  formatDateStrBr,
  formatTimeRange,
  getMaceioParts,
  getNextValidDayMaceioDateStr,
  getWeekDaysMonToSat,
} from "../utils/datetime";

const HOUR_HEIGHT_PX = 58;
const START_MINUTES = 7 * 60; // 07:00
const END_MINUTES = 22 * 60 + 15; // 22:15
const TOTAL_GRID_HEIGHT = ((END_MINUTES - START_MINUTES) / 60) * HOUR_HEIGHT_PX;

function getBlockClasses(status: ReservaItem["status"]): string {
  if (status === "confirmada") {
    return "border-l-4 border-l-emerald-600 bg-emerald-50/95 text-emerald-950 ring-1 ring-emerald-200/80 hover:bg-emerald-100/90 dark:border-l-emerald-400 dark:bg-emerald-950/75 dark:text-emerald-100 dark:ring-emerald-800/70";
  }
  if (status === "pendente") {
    return "border-l-4 border-l-amber-500 bg-amber-50/95 text-amber-950 ring-1 ring-amber-300/80 hover:bg-amber-100/90 dark:border-l-amber-400 dark:bg-amber-950/75 dark:text-amber-100 dark:ring-amber-800/70";
  }
  return "border-l-4 border-l-rose-400 bg-slate-100/80 text-slate-500 line-through ring-1 ring-slate-200 hover:bg-slate-200/70 dark:border-l-rose-500 dark:bg-slate-800/70 dark:text-slate-400 dark:ring-slate-700";
}

interface PositionedReserva {
  reserva: ReservaItem;
  startMin: number;
  endMin: number;
  colIndex: number;
  totalCols: number;
}

/**
 * Particiona eventos simultâneos em colunas paralelas dentro do mesmo dia/lab,
 * evitando sobreposição total na visão Semanal ("Todos") ou com "Mostrar canceladas".
 */
function layoutOverlappingEvents(events: ReservaItem[]): PositionedReserva[] {
  if (events.length === 0) return [];

  const items = events
    .map((reserva) => ({
      reserva,
      startMin: getMaceioParts(reserva.inicio).minutesSinceMidnight,
      endMin: getMaceioParts(reserva.fim).minutesSinceMidnight,
    }))
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  const clusters: Array<typeof items> = [];
  let currentCluster: typeof items = [];
  let clusterMaxEnd = -1;

  for (const item of items) {
    if (currentCluster.length === 0 || item.startMin < clusterMaxEnd) {
      currentCluster.push(item);
      clusterMaxEnd = Math.max(clusterMaxEnd, item.endMin);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterMaxEnd = item.endMin;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const positioned: PositionedReserva[] = [];
  for (const cluster of clusters) {
    const columnEndTimes: number[] = [];
    const assigned: Array<{
      reserva: ReservaItem;
      startMin: number;
      endMin: number;
      colIndex: number;
    }> = [];

    for (const item of cluster) {
      let colIndex = columnEndTimes.findIndex((endTime) => endTime <= item.startMin);
      if (colIndex === -1) {
        colIndex = columnEndTimes.length;
        columnEndTimes.push(item.endMin);
      } else {
        columnEndTimes[colIndex] = item.endMin;
      }
      assigned.push({ ...item, colIndex });
    }

    const totalCols = Math.max(1, columnEndTimes.length);
    for (const entry of assigned) {
      positioned.push({ ...entry, totalCols });
    }
  }

  return positioned;
}

export function AgendaPage() {
  const { refreshPendingCount } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<"semanal" | "diaria">("semanal");
  const [anchorDate, setAnchorDate] = useState(() => getNextValidDayMaceioDateStr());
  const [laboratorios, setLaboratorios] = useState<Laboratorio[]>([]);
  const [labsLoaded, setLabsLoaded] = useState(false);
  const [selectedLabId, setSelectedLabId] = useState<string>(
    () => searchParams.get("laboratorio_id") ?? ""
  );
  const [showCancelled, setShowCancelled] = useState(false);

  const [reservas, setReservas] = useState<ReservaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [novaModalOpen, setNovaModalOpen] = useState(false);
  const [novaPreset, setNovaPreset] = useState<NovaReservaPreset | null>(null);

  const [detailReserva, setDetailReserva] = useState<ReservaItem | null>(null);
  const [approveTarget, setApproveTarget] = useState<ReservaItem | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<ReservaItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ReservaItem | null>(null);
  const [auditTarget, setAuditTarget] = useState<ReservaItem | null>(null);

  const weekDays = useMemo(() => getWeekDaysMonToSat(anchorDate), [anchorDate]);

  useEffect(() => {
    laboratoriosApi
      .list({ page: 1, pageSize: 100 })
      .then((res) => {
        setLaboratorios(res.data);
        const paramLab = searchParams.get("laboratorio_id");
        if (paramLab) {
          setSelectedLabId(paramLab);
        } else if (res.data.length > 0) {
          setSelectedLabId((prev) => prev || String(res.data[0].id));
        }
      })
      .catch((err) => setError(err))
      .finally(() => setLabsLoaded(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincroniza filtro de laboratório com navegação Back/Forward na URL
  useEffect(() => {
    const paramLab = searchParams.get("laboratorio_id");
    if (paramLab && paramLab !== selectedLabId) {
      setSelectedLabId(paramLab);
    }
  }, [searchParams, selectedLabId]);

  const loadReservas = useCallback(async () => {
    if (!labsLoaded) return;
    setLoading(true);
    setError(null);
    try {
      const startDate = viewMode === "semanal" ? weekDays[0].dateStr : anchorDate;
      const endDate = viewMode === "semanal" ? weekDays[5].dateStr : anchorDate;
      const labFilter =
        viewMode === "semanal" && selectedLabId && selectedLabId !== "all"
          ? Number(selectedLabId)
          : undefined;

      const res = await reservasApi.list({
        laboratorio_id: labFilter,
        de: buildMaceioIso(startDate, "00:00:00"),
        ate: buildMaceioIso(endDate, "23:59:59"),
        incluir_canceladas: showCancelled,
        page: 1,
        pageSize: 500,
      });
      setReservas(res.data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [labsLoaded, viewMode, weekDays, anchorDate, selectedLabId, showCancelled]);

  useEffect(() => {
    void loadReservas();
  }, [loadReservas]);

  const handleNavigateRange = (direction: -1 | 1) => {
    if (viewMode === "semanal") {
      setAnchorDate((prev) => addDaysToDateStr(prev, direction * 7));
    } else {
      setAnchorDate((prev) => {
        let next = addDaysToDateStr(prev, direction);
        // Pula domingo na navegação diária
        const [y, m, d] = next.split("-").map(Number);
        if (new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay() === 0) {
          next = addDaysToDateStr(next, direction);
        }
        return next;
      });
    }
  };

  const handleOpenNewAtSlot = (labId: number | undefined, dateStr: string, hour: number) => {
    const startSlot = `${String(hour).padStart(2, "0")}:00`;
    const endSlot = addMinutesToTimeStr(startSlot, 120);
    setNovaPreset({
      laboratorioId:
        labId ??
        (selectedLabId && selectedLabId !== "all"
          ? Number(selectedLabId)
          : laboratorios.find((l) => l.ativo)?.id),
      dateStr,
      inicioTime: startSlot,
      fimTime: endSlot,
    });
    setNovaModalOpen(true);
  };

  const handleRefreshAll = () => {
    void loadReservas();
    void refreshPendingCount();
  };

  const renderEventCard = (item: PositionedReserva) => {
    const { reserva: r, startMin, endMin, colIndex, totalCols } = item;
    const topPx = Math.max(
      0,
      ((startMin - START_MINUTES) / 60) * HOUR_HEIGHT_PX
    );
    const heightPx = Math.max(
      34,
      ((endMin - startMin) / 60) * HOUR_HEIGHT_PX - 2
    );
    const widthPct = 100 / totalCols;
    const leftPct = colIndex * widthPct;

    return (
      <button
        key={r.id}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setDetailReserva(r);
        }}
        style={{
          top: `${topPx}px`,
          height: `${heightPx}px`,
          left: `calc(${leftPct}% + 3px)`,
          width: `calc(${widthPct}% - 6px)`,
        }}
        className={`absolute z-10 flex flex-col overflow-hidden rounded-lg px-2 py-1 text-left shadow-xs transition focus-visible:outline-2 focus-visible:outline-blue-600 ${getBlockClasses(
          r.status
        )}`}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="truncate font-mono-tabular text-[11px] font-bold">
            {formatTimeRange(r.inicio, r.fim)}
            {viewMode === "semanal" && selectedLabId === "all"
              ? ` • ${r.laboratorio_nome}`
              : ""}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            {r.status === "pendente" && <Clock className="h-3 w-3" />}
            {r.grupo_recorrencia_id && <Repeat className="h-3 w-3 text-cyan-600 dark:text-cyan-400" />}
          </span>
        </div>
        <p className="truncate text-xs font-semibold leading-tight">{r.finalidade}</p>
        {heightPx >= 52 && (
          <p className="mt-0.5 truncate text-[11px] opacity-80">{r.usuario_nome}</p>
        )}
      </button>
    );
  };

  const rangeTitle =
    viewMode === "semanal"
      ? `${weekDays[0].displayDate} a ${weekDays[5].displayDate}`
      : formatDateStrBr(anchorDate);

  return (
    <div className="space-y-4">
      {/* Busca Rápida de Disponibilidade (&&) */}
      <DisponibilidadePanel
        onSelectSlot={(preset) => {
          setNovaPreset(preset);
          setNovaModalOpen(true);
        }}
      />

      {/* Toolbar Principal da Agenda */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Switcher Semanal / Diária */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode("semanal")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "semanal"
                  ? "bg-white text-[#0F3D73] shadow-xs dark:bg-slate-900 dark:text-cyan-400"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Semanal
            </button>
            <button
              type="button"
              onClick={() => setViewMode("diaria")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "diaria"
                  ? "bg-white text-[#0F3D73] shadow-xs dark:bg-slate-900 dark:text-cyan-400"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              Diária (Labs)
            </button>
          </div>

          {/* Navegação de datas */}
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => handleNavigateRange(-1)}
              aria-label="Período anterior"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(getNextValidDayMaceioDateStr())}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Hoje
            </button>
            <span className="px-2 font-mono-tabular text-xs font-bold text-slate-900 dark:text-white">
              {rangeTitle}
            </span>
            <button
              type="button"
              onClick={() => handleNavigateRange(1)}
              aria-label="Próximo período"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Seletor de laboratório (na visão semanal) */}
          {viewMode === "semanal" && (
            <select
              aria-label="Selecionar laboratório"
              value={selectedLabId}
              onChange={(e) => {
                setSelectedLabId(e.target.value);
                if (e.target.value && e.target.value !== "all") {
                  setSearchParams({ laboratorio_id: e.target.value });
                } else {
                  setSearchParams({});
                }
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="all">Todos os laboratórios</option>
              {laboratorios.map((lab) => (
                <option key={lab.id} value={lab.id}>
                  Lab {lab.nome} {!lab.ativo ? "(Manutenção)" : ""}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={showCancelled}
              onChange={(e) => setShowCancelled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Mostrar canceladas
          </label>

          <button
            type="button"
            onClick={() => {
              setNovaPreset({
                laboratorioId:
                  selectedLabId && selectedLabId !== "all"
                    ? Number(selectedLabId)
                    : undefined,
                dateStr: anchorDate,
              });
              setNovaModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B2545] dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-4 w-4" />
            Nova Reserva
          </button>
        </div>
      </div>

      {/* Legenda de status */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs border-l-3 border-emerald-600 bg-emerald-100 dark:bg-emerald-900" />
            Confirmada
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs border-l-3 border-amber-500 bg-amber-100 dark:bg-amber-900" />
            Pendente
          </span>
          {showCancelled && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs border-l-3 border-rose-400 bg-slate-200 dark:bg-slate-700" />
              Cancelada
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Repeat className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
            Série recorrente
          </span>
        </div>
        <span>Clique em um horário livre para agendar ou em uma reserva para detalhes.</span>
      </div>

      {error ? <PgErrorAlert error={error} /> : null}

      {/* Grade Visual da Agenda */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="space-y-3 p-5">
            <SkeletonBlock className="h-10 w-full" />
            <SkeletonBlock className="h-[420px] w-full" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[820px]">
              {/* Cabeçalho das colunas */}
              <div
                className="grid border-b border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-950/70"
                style={{
                  gridTemplateColumns: `68px repeat(${
                    viewMode === "semanal" ? 6 : Math.max(1, laboratorios.length)
                  }, minmax(120px, 1fr))`,
                }}
              >
                <div className="border-r border-slate-200 px-2 py-3 text-center font-mono-tabular text-[11px] font-semibold text-slate-400 dark:border-slate-800">
                  UTC-3
                </div>

                {viewMode === "semanal"
                  ? weekDays.map((day) => (
                      <div
                        key={day.dateStr}
                        className={`border-r border-slate-200 px-3 py-2.5 text-center last:border-r-0 dark:border-slate-800 ${
                          day.isToday
                            ? "bg-blue-50/80 dark:bg-blue-950/40"
                            : ""
                        }`}
                      >
                        <p className="text-xs font-semibold text-slate-500 uppercase dark:text-slate-400">
                          {day.shortLabel}
                        </p>
                        <p
                          className={`mt-0.5 font-mono-tabular text-sm font-bold ${
                            day.isToday
                              ? "text-[#0F3D73] dark:text-cyan-400"
                              : "text-slate-900 dark:text-white"
                          }`}
                        >
                          {day.displayDate}
                        </p>
                      </div>
                    ))
                  : laboratorios.map((lab) => (
                      <div
                        key={lab.id}
                        className="border-r border-slate-200 px-3 py-2.5 text-center last:border-r-0 dark:border-slate-800"
                      >
                        <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          Lab {lab.nome}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {lab.ativo ? `${lab.capacidade} lugares` : "Em manutenção"}
                        </p>
                      </div>
                    ))}
              </div>

              {/* Corpo da Grade com Linhas Horárias 07:00..22:15 */}
              <div
                className="grid"
                style={{
                  gridTemplateColumns: `68px repeat(${
                    viewMode === "semanal" ? 6 : Math.max(1, laboratorios.length)
                  }, minmax(120px, 1fr))`,
                }}
              >
                {/* Coluna de Horas */}
                <div
                  className="relative border-r border-slate-200 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-950/30"
                  style={{ height: `${TOTAL_GRID_HEIGHT}px` }}
                >
                  {AGENDA_HOURS.map((hour, idx) => (
                    <div
                      key={hour}
                      style={{ top: `${idx * HOUR_HEIGHT_PX}px` }}
                      className="absolute inset-x-0 px-2 pt-1 text-right font-mono-tabular text-[11px] font-medium text-slate-400"
                    >
                      {String(hour).padStart(2, "0")}:00
                    </div>
                  ))}
                </div>

                {/* Colunas de Dias (Semanal) ou Laboratórios (Diária) */}
                {viewMode === "semanal"
                  ? weekDays.map((day) => {
                      const dayEvents = layoutOverlappingEvents(
                        reservas.filter(
                          (r) => getMaceioParts(r.inicio).dateStr === day.dateStr
                        )
                      );
                      return (
                        <div
                          key={day.dateStr}
                          style={{ height: `${TOTAL_GRID_HEIGHT}px` }}
                          className="relative border-r border-slate-200 last:border-r-0 dark:border-slate-800"
                        >
                          {AGENDA_HOURS.slice(0, -1).map((hour, idx) => {
                            const slotLabel = `Agendar em ${day.shortLabel} ${day.displayDate} às ${String(
                              hour
                            ).padStart(2, "0")}:00`;
                            return (
                              <button
                                key={hour}
                                type="button"
                                aria-label={slotLabel}
                                title={slotLabel}
                                onClick={() =>
                                  handleOpenNewAtSlot(undefined, day.dateStr, hour)
                                }
                                style={{
                                  top: `${idx * HOUR_HEIGHT_PX}px`,
                                  height: `${HOUR_HEIGHT_PX}px`,
                                }}
                                className="absolute inset-x-0 border-b border-slate-100 transition hover:bg-cyan-50/50 dark:border-slate-800/70 dark:hover:bg-cyan-950/20"
                              />
                            );
                          })}
                          {dayEvents.map(renderEventCard)}
                        </div>
                      );
                    })
                  : laboratorios.map((lab) => {
                      const labEvents = layoutOverlappingEvents(
                        reservas.filter(
                          (r) =>
                            r.laboratorio_id === lab.id &&
                            getMaceioParts(r.inicio).dateStr === anchorDate
                        )
                      );
                      return (
                        <div
                          key={lab.id}
                          style={{ height: `${TOTAL_GRID_HEIGHT}px` }}
                          className={`relative border-r border-slate-200 last:border-r-0 dark:border-slate-800 ${
                            !lab.ativo ? "bg-slate-100/60 dark:bg-slate-950/60" : ""
                          }`}
                        >
                          {AGENDA_HOURS.slice(0, -1).map((hour, idx) => {
                            const slotLabel = lab.ativo
                              ? `Agendar Lab ${lab.nome} às ${String(hour).padStart(
                                  2,
                                  "0"
                                )}:00`
                              : `Lab ${lab.nome} em manutenção`;
                            return (
                              <button
                                key={hour}
                                type="button"
                                disabled={!lab.ativo}
                                aria-label={slotLabel}
                                title={slotLabel}
                                onClick={() =>
                                  handleOpenNewAtSlot(lab.id, anchorDate, hour)
                                }
                                style={{
                                  top: `${idx * HOUR_HEIGHT_PX}px`,
                                  height: `${HOUR_HEIGHT_PX}px`,
                                }}
                                className="absolute inset-x-0 border-b border-slate-100 transition hover:bg-cyan-50/50 disabled:cursor-not-allowed disabled:hover:bg-transparent dark:border-slate-800/70 dark:hover:bg-cyan-950/20"
                              />
                            );
                          })}
                          {labEvents.map(renderEventCard)}
                        </div>
                      );
                    })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modais & Drawers */}
      <NovaReservaModal
        open={novaModalOpen}
        laboratorios={laboratorios}
        preset={novaPreset}
        onClose={() => setNovaModalOpen(false)}
        onCreated={({ count, status }) => {
          showToast({
            variant: "success",
            title:
              count > 1
                ? `Série recorrente criada (${count} semanas)`
                : "Reserva criada com sucesso",
            description: `Status atribuído pelo PostgreSQL: ${status}.`,
          });
          handleRefreshAll();
        }}
      />

      <ReservaDetailDrawer
        reserva={detailReserva}
        open={Boolean(detailReserva)}
        onClose={() => setDetailReserva(null)}
        onApprove={(r) => {
          setDetailReserva(null);
          setApproveTarget(r);
        }}
        onReschedule={(r) => {
          setDetailReserva(null);
          setRescheduleTarget(r);
        }}
        onCancel={(r) => {
          setDetailReserva(null);
          setCancelTarget(r);
        }}
        onViewHistory={(r) => {
          setDetailReserva(null);
          setAuditTarget(r);
        }}
      />

      <AprovarReservaModal
        open={Boolean(approveTarget)}
        reserva={approveTarget}
        onClose={() => setApproveTarget(null)}
        onApproved={(updated) => {
          showToast({
            variant: "success",
            title: `Reserva #${updated.id} aprovada`,
            description: "Status atualizado para confirmada e registrado na auditoria.",
          });
          handleRefreshAll();
        }}
      />

      <ReagendarReservaModal
        open={Boolean(rescheduleTarget)}
        reserva={rescheduleTarget}
        laboratorios={laboratorios}
        onClose={() => setRescheduleTarget(null)}
        onRescheduled={(updated) => {
          showToast({
            variant: "success",
            title: `Reserva #${updated.id} reagendada`,
            description:
              updated.status === "pendente"
                ? "A reserva voltou para pendente de aprovação."
                : "Novo horário confirmado.",
          });
          handleRefreshAll();
        }}
      />

      <CancelarReservaModal
        open={Boolean(cancelTarget)}
        reserva={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onCancelled={(count) => {
          showToast({
            variant: "info",
            title:
              count > 1
                ? `${count} reservas da série foram canceladas`
                : "Reserva cancelada",
            description: "Horário liberado imediatamente pela constraint EXCLUDE parcial.",
          });
          handleRefreshAll();
        }}
      />

      <AuditoriaDrawer
        reserva={auditTarget}
        open={Boolean(auditTarget)}
        onClose={() => setAuditTarget(null)}
      />
    </div>
  );
}
