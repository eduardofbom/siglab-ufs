import { ArrowRight, ExternalLink, History, ShieldCheck, User } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { reservasApi } from "../../services/api";
import type { LogReservaItem, ReservaItem } from "../../types/api";
import { formatDateBr, formatDateTimeBr, formatTimeRange } from "../../utils/datetime";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { PgErrorAlert } from "../ui/PgErrorAlert";
import { SkeletonBlock } from "../ui/Skeleton";
import { AcaoLogBadge, StatusReservaBadge } from "../ui/StatusBadge";

interface AuditoriaDrawerProps {
  reserva: ReservaItem | null;
  reservaId?: number | null;
  open: boolean;
  onClose: () => void;
}

export function AuditoriaDrawer({
  reserva,
  reservaId,
  open,
  onClose,
}: AuditoriaDrawerProps) {
  const { usuario } = useAuth();
  const targetId = reserva?.id ?? reservaId ?? null;
  const [logs, setLogs] = useState<LogReservaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!open || !targetId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    reservasApi
      .getAuditoria(targetId)
      .then((res) => {
        if (!cancelled) setLogs(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, targetId]);

  const canOpenGlobalAudit =
    usuario?.perfil === "tecnico" || usuario?.perfil === "professor";

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={targetId ? `Histórico da Reserva #${targetId}` : "Histórico de Auditoria"}
      subtitle="Eventos gravados automaticamente por trigger em log_reservas (append-only)"
      footer={
        <>
          {canOpenGlobalAudit && targetId && (
            <Link
              to={`/auditoria?reserva_id=${targetId}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Ver na Auditoria Global
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0F3D73] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0B2545]"
          >
            Fechar
          </button>
        </>
      }
    >
      {reserva && (
        <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Lab {reserva.laboratorio_nome} •{" "}
              <span className="font-mono-tabular">
                {formatDateBr(reserva.inicio)} ({formatTimeRange(reserva.inicio, reserva.fim)})
              </span>
            </span>
            <StatusReservaBadge status={reserva.status} />
          </div>
          <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
            {reserva.finalidade}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Solicitante: {reserva.usuario_nome} ({reserva.usuario_perfil})
          </p>
        </div>
      )}

      <div className="mb-4 flex items-center gap-2 rounded-lg bg-cyan-50/80 px-3 py-2 text-xs font-medium text-cyan-900 ring-1 ring-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-200 dark:ring-cyan-900">
        <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
        Registro imutável protegido por trigger <code className="font-mono">append-only</code> no PostgreSQL.
      </div>

      {error ? <PgErrorAlert error={error} className="mb-4" /> : null}

      {loading ? (
        <div className="space-y-4">
          <SkeletonBlock className="h-24 w-full" />
          <SkeletonBlock className="h-24 w-full" />
        </div>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={History}
          title="Nenhum evento registrado"
          description="Ainda não existem registros de auditoria para esta reserva."
        />
      ) : (
        <ol className="relative space-y-5 border-l-2 border-slate-200 pl-5 dark:border-slate-800">
          {logs.map((event) => (
            <li key={event.id} className="relative">
              <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-[#0891B2] dark:border-slate-900 dark:bg-cyan-400" />
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <AcaoLogBadge acao={event.acao} />
                  <time className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                    {formatDateTimeBr(event.alterado_em)}
                  </time>
                </div>

                {/* Status diff */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-medium text-slate-500 dark:text-slate-400">
                    Status:
                  </span>
                  {event.status_anterior ? (
                    <>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {event.status_anterior}
                      </span>
                      <ArrowRight className="h-3 w-3 text-slate-400" />
                    </>
                  ) : null}
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                    {event.status_novo}
                  </span>
                </div>

                {/* Lab diff on rescheduling */}
                {event.acao === "reagendamento" &&
                  event.laboratorio_anterior_id &&
                  event.laboratorio_novo_id &&
                  event.laboratorio_anterior_id !== event.laboratorio_novo_id && (
                    <p className="mt-2 font-mono-tabular text-xs font-semibold text-cyan-800 dark:text-cyan-300">
                      Troca de sala: Lab #{event.laboratorio_anterior_id} → Lab{" "}
                      {event.laboratorio_nome ?? `#${event.laboratorio_novo_id}`}
                    </p>
                  )}

                {/* Period diff on rescheduling */}
                {event.acao === "reagendamento" &&
                  event.periodo_anterior_inicio &&
                  event.periodo_anterior_fim &&
                  event.periodo_novo_inicio &&
                  event.periodo_novo_fim && (
                    <div className="mt-2 rounded-lg bg-amber-50/70 p-2 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-200">
                      <p className="font-mono-tabular">
                        <span className="line-through opacity-75">
                          {formatDateBr(event.periodo_anterior_inicio)}{" "}
                          {formatTimeRange(
                            event.periodo_anterior_inicio,
                            event.periodo_anterior_fim
                          )}
                        </span>
                        {" → "}
                        <strong>
                          {formatDateBr(event.periodo_novo_inicio)}{" "}
                          {formatTimeRange(
                            event.periodo_novo_inicio,
                            event.periodo_novo_fim
                          )}
                        </strong>
                      </p>
                    </div>
                  )}

                {event.motivo && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 italic dark:bg-slate-800/70 dark:text-slate-300">
                    “{event.motivo}”
                  </p>
                )}

                <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <User className="h-3.5 w-3.5" />
                  <span>
                    Autor: <strong>{event.alterado_por_nome ?? "Sistema"}</strong>
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Drawer>
  );
}
