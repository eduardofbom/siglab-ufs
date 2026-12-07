import {
  Ban,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  Repeat,
  User,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import type { ReservaItem } from "../../types/api";
import {
  formatDateBr,
  formatDuration,
  formatTimeRange,
  isFutureIso,
} from "../../utils/datetime";
import { Drawer } from "../ui/Drawer";
import {
  PerfilBadge,
  RecorrenciaBadge,
  StatusReservaBadge,
  TipoLabBadge,
} from "../ui/StatusBadge";

interface ReservaDetailDrawerProps {
  reserva: ReservaItem | null;
  open: boolean;
  onClose: () => void;
  onApprove: (reserva: ReservaItem) => void;
  onReschedule: (reserva: ReservaItem) => void;
  onCancel: (reserva: ReservaItem) => void;
  onViewHistory: (reserva: ReservaItem) => void;
}

export function ReservaDetailDrawer({
  reserva,
  open,
  onClose,
  onApprove,
  onReschedule,
  onCancel,
  onViewHistory,
}: ReservaDetailDrawerProps) {
  const { usuario } = useAuth();
  if (!reserva) return null;

  const isFuture = isFutureIso(reserva.inicio);
  const isOwnerOrTecnico =
    usuario?.perfil === "tecnico" || usuario?.id === reserva.usuario_id;
  const canApprove =
    isFuture &&
    reserva.status === "pendente" &&
    (usuario?.perfil === "tecnico" || usuario?.perfil === "professor");
  const canModify =
    isFuture && reserva.status !== "cancelada" && isOwnerOrTecnico;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`Reserva #${reserva.id}`}
      subtitle={`${formatDateBr(reserva.inicio)} • ${formatTimeRange(
        reserva.inicio,
        reserva.fim
      )}`}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onViewHistory(reserva)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <History className="h-3.5 w-3.5" />
            Ver Histórico
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {canApprove && (
              <button
                type="button"
                onClick={() => onApprove(reserva)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Aprovar
              </button>
            )}
            {canModify && (
              <>
                <button
                  type="button"
                  onClick={() => onReschedule(reserva)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D73] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0B2545]"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  Reagendar
                </button>
                <button
                  type="button"
                  onClick={() => onCancel(reserva)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <Ban className="h-3.5 w-3.5" />
                  Cancelar
                </button>
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusReservaBadge status={reserva.status} />
          {reserva.grupo_recorrencia_id && <RecorrenciaBadge />}
          {!isFuture && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
              Ocorrência passada (somente leitura)
            </span>
          )}
        </div>

        <div>
          <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Finalidade
          </p>
          <p className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
            {reserva.finalidade}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-start gap-2.5">
            <Building2 className="mt-0.5 h-4 w-4 text-[#0891B2]" />
            <div>
              <p className="text-xs text-slate-500">Laboratório</p>
              <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Lab {reserva.laboratorio_nome}
              </p>
              <div className="mt-1">
                <TipoLabBadge tipo={reserva.laboratorio_tipo} />
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 text-[#0891B2]" />
            <div>
              <p className="text-xs text-slate-500">Horário (America/Maceio)</p>
              <p className="font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
                {formatDateBr(reserva.inicio)}
              </p>
              <p className="font-mono-tabular text-xs text-slate-600 dark:text-slate-400">
                {formatTimeRange(reserva.inicio, reserva.fim)} (
                {formatDuration(reserva.duracao_minutos)})
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 sm:col-span-2">
            <User className="mt-0.5 h-4 w-4 text-[#0891B2]" />
            <div>
              <p className="text-xs text-slate-500">Solicitante</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {reserva.usuario_nome}
                </span>
                <PerfilBadge perfil={reserva.usuario_perfil} />
              </div>
            </div>
          </div>
        </div>

        {reserva.grupo_recorrencia_id && (
          <div className="flex items-start gap-2.5 rounded-xl border border-cyan-200 bg-cyan-50/60 p-3.5 text-xs text-cyan-900 dark:border-cyan-900/60 dark:bg-cyan-950/30 dark:text-cyan-200">
            <Repeat className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
            <div>
              <p className="font-semibold">Parte de uma série recorrente semanal</p>
              <p className="mt-0.5 font-mono text-[11px] opacity-80">
                Grupo: {reserva.grupo_recorrencia_id}
              </p>
            </div>
          </div>
        )}

        {reserva.motivo_cancelamento && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
            <p className="font-semibold">Motivo do cancelamento:</p>
            <p className="mt-1 italic">“{reserva.motivo_cancelamento}”</p>
          </div>
        )}
      </div>
    </Drawer>
  );
}
