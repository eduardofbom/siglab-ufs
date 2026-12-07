import { AlertTriangle, CheckCircle2, Loader2, Repeat } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { reservasApi } from "../../services/api";
import type { Laboratorio, ReservaItem } from "../../types/api";
import {
  TIME_SLOTS_15M,
  buildMaceioIso,
  formatDateBr,
  formatDuration,
  formatTimeRange,
  getIsoDowFromDateStr,
  getMaceioParts,
  parseTimeToMinutes,
} from "../../utils/datetime";
import { Modal } from "../ui/Modal";
import { PgErrorAlert } from "../ui/PgErrorAlert";

// ----------------------------------------------------------------------------
// 1. Modal de Confirmação de Aprovação (Decisão UX #6B)
// ----------------------------------------------------------------------------
interface AprovarModalProps {
  open: boolean;
  reserva: ReservaItem | null;
  onClose: () => void;
  onApproved: (updated: ReservaItem) => void;
}

export function AprovarReservaModal({
  open,
  reserva,
  onClose,
  onApproved,
}: AprovarModalProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const handleConfirm = async () => {
    if (!reserva) return;
    setError(null);
    setSaving(true);
    try {
      const updated = await reservasApi.approve(reserva.id);
      onApproved(updated);
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Confirmar Aprovação da Reserva"
      subtitle="A mudança de status será registrada na auditoria imutável (log_reservas)."
      size="sm"
    >
      {error ? <PgErrorAlert error={error} className="mb-4" /> : null}

      {reserva && (
        <div className="space-y-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-950/60">
            <p className="font-display font-bold text-slate-900 dark:text-white">
              Lab {reserva.laboratorio_nome} •{" "}
              <span className="font-mono-tabular">
                {formatDateBr(reserva.inicio)} ({formatTimeRange(reserva.inicio, reserva.fim)})
              </span>
            </p>
            <p className="mt-1 text-slate-700 dark:text-slate-300">
              {reserva.finalidade}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Solicitante: <strong>{reserva.usuario_nome}</strong> ({reserva.usuario_perfil})
            </p>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300">
            Deseja aprovar esta solicitação e alterar o status de{" "}
            <strong className="text-amber-700 dark:text-amber-400">pendente</strong> para{" "}
            <strong className="text-emerald-700 dark:text-emerald-400">confirmada</strong>?
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirm()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Aprovar reserva
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ----------------------------------------------------------------------------
// 2. Modal de Reagendamento
// ----------------------------------------------------------------------------
interface ReagendarModalProps {
  open: boolean;
  reserva: ReservaItem | null;
  laboratorios: Laboratorio[];
  onClose: () => void;
  onRescheduled: (updated: ReservaItem) => void;
}

export function ReagendarReservaModal({
  open,
  reserva,
  laboratorios,
  onClose,
  onRescheduled,
}: ReagendarModalProps) {
  const { usuario } = useAuth();
  const [laboratorioId, setLaboratorioId] = useState(0);
  const [dateStr, setDateStr] = useState("");
  const [inicioTime, setInicioTime] = useState("14:00");
  const [fimTime, setFimTime] = useState("16:00");
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!open || !reserva) return;
    setError(null);
    setMotivo("");
    setLaboratorioId(reserva.laboratorio_id);
    const startParts = getMaceioParts(reserva.inicio);
    const endParts = getMaceioParts(reserva.fim);
    setDateStr(startParts.dateStr);
    setInicioTime(startParts.timeStr);
    setFimTime(endParts.timeStr);
  }, [open, reserva]);

  const willRevertToPending =
    usuario?.perfil === "monitor" && reserva?.status === "confirmada";
  const durationMinutes =
    parseTimeToMinutes(fimTime) - parseTimeToMinutes(inicioTime);
  const isSunday = dateStr ? getIsoDowFromDateStr(dateStr) === 7 : false;
  const isDurationValid = durationMinutes >= 45 && durationMinutes <= 180;

  // Garante compatibilidade com horários válidos fora de múltiplos de 15 min (ex.: 08:00–09:40)
  const startOptions = useMemo(() => {
    const base = TIME_SLOTS_15M.slice(0, -3);
    if (inicioTime && !base.includes(inicioTime)) {
      return [...base, inicioTime].sort(
        (a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b)
      );
    }
    return base;
  }, [inicioTime]);

  const endOptions = useMemo(() => {
    const base = TIME_SLOTS_15M.slice(3);
    if (fimTime && !base.includes(fimTime)) {
      return [...base, fimTime].sort(
        (a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b)
      );
    }
    return base;
  }, [fimTime]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reserva) return;
    setError(null);
    if (isSunday) {
      setError("Domingos são bloqueados pela janela oficial da UFS (segunda a sábado).");
      return;
    }
    if (!isDurationValid) {
      setError("A duração deve estar entre 45 minutos e 3 horas.");
      return;
    }
    setSaving(true);
    try {
      const updated = await reservasApi.reschedule(reserva.id, {
        laboratorio_id: Number(laboratorioId),
        inicio: buildMaceioIso(dateStr, inicioTime),
        fim: buildMaceioIso(dateStr, fimTime),
        motivo: motivo.trim() || undefined,
      });
      onRescheduled(updated);
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={reserva ? `Reagendar Reserva #${reserva.id}` : "Reagendar Reserva"}
      subtitle="O novo horário será validado pela constraint EXCLUDE (23P01) e gravado na auditoria."
      size="md"
    >
      {willRevertToPending && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Atenção: ao reagendar uma reserva já aprovada como monitor, ela voltará
            para o status <strong>Pendente</strong> aguardando nova aprovação.
          </span>
        </div>
      )}

      {error ? <PgErrorAlert error={error} className="mb-4" /> : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reag-lab"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Laboratório
            </label>
            <select
              id="reag-lab"
              value={laboratorioId}
              onChange={(e) => setLaboratorioId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {laboratorios.map((lab) => (
                <option key={lab.id} value={lab.id}>
                  Lab {lab.nome} {!lab.ativo ? "(Manutenção)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="reag-data"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Nova data
            </label>
            <input
              id="reag-data"
              type="date"
              required
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className={`w-full rounded-xl border bg-white px-3 py-2.5 font-mono-tabular text-sm text-slate-900 dark:bg-slate-950 dark:text-white ${
                isSunday
                  ? "border-rose-400"
                  : "border-slate-300 dark:border-slate-700"
              }`}
            />
            {isSunday && (
              <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                Domingo bloqueado (selecione entre segunda e sábado).
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="reag-inicio"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Início
            </label>
            <select
              id="reag-inicio"
              value={inicioTime}
              onChange={(e) => setInicioTime(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono-tabular text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {startOptions.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="reag-fim"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Término{" "}
              <span
                className={
                  isDurationValid
                    ? "font-mono-tabular text-xs text-emerald-600 dark:text-emerald-400"
                    : "font-mono-tabular text-xs text-rose-600 dark:text-rose-400"
                }
              >
                ({durationMinutes > 0 ? formatDuration(durationMinutes) : "inválido"}
                {!isDurationValid ? " • 45m–3h" : ""})
              </span>
            </label>
            <select
              id="reag-fim"
              value={fimTime}
              onChange={(e) => setFimTime(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono-tabular text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {endOptions.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="reag-motivo"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Motivo / Observação{" "}
            <span className="text-xs font-normal text-slate-400">
              (opcional — gravado em log_reservas)
            </span>
          </label>
          <input
            id="reag-motivo"
            type="text"
            maxLength={300}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ex.: Troca de sala solicitada pelo departamento"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0B2545] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Salvar novo horário
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ----------------------------------------------------------------------------
// 3. Modal de Cancelamento (motivo obrigatório + cancelar série)
// ----------------------------------------------------------------------------
interface CancelarModalProps {
  open: boolean;
  reserva: ReservaItem | null;
  onClose: () => void;
  onCancelled: (count: number) => void;
}

export function CancelarReservaModal({
  open,
  reserva,
  onClose,
  onCancelled,
}: CancelarModalProps) {
  const [motivo, setMotivo] = useState("");
  const [cancelarSerie, setCancelarSerie] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (open) {
      setMotivo("");
      setCancelarSerie(false);
      setError(null);
    }
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reserva) return;
    setError(null);
    setSaving(true);
    try {
      const res = await reservasApi.cancel(reserva.id, {
        motivo: motivo.trim(),
        cancelar_serie: cancelarSerie,
      });
      onCancelled(res.canceladas);
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={reserva ? `Cancelar Reserva #${reserva.id}` : "Cancelar Reserva"}
      subtitle="O motivo é obrigatório e validado por constraint CHECK no PostgreSQL."
      size="sm"
    >
      {error ? <PgErrorAlert error={error} className="mb-4" /> : null}

      {reserva && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">
              Lab {reserva.laboratorio_nome} • {formatDateBr(reserva.inicio)} (
              {formatTimeRange(reserva.inicio, reserva.fim)})
            </p>
            <p className="mt-0.5">{reserva.finalidade}</p>
          </div>

          <div>
            <label
              htmlFor="cancel-motivo"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Motivo do cancelamento <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <textarea
              id="cancel-motivo"
              required
              minLength={3}
              maxLength={500}
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex.: Aula transferida para o auditório do DCOMP"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {reserva.grupo_recorrencia_id && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/60 p-3 dark:border-rose-900/60 dark:bg-rose-950/30">
              <input
                type="checkbox"
                checked={cancelarSerie}
                onChange={(e) => setCancelarSerie(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-rose-300 text-rose-600"
              />
              <div className="text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-rose-900 dark:text-rose-200">
                  <Repeat className="h-3.5 w-3.5" />
                  Cancelar toda a série futura
                </span>
                <span className="mt-0.5 block text-rose-800/80 dark:text-rose-300/80">
                  Executa <code className="font-mono">fn_cancelar_serie_reservas</code> em transação atômica cancelando todas as ocorrências futuras ativas desta série.
                </span>
              </div>
            </label>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Voltar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {cancelarSerie ? "Cancelar série futura" : "Confirmar cancelamento"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
