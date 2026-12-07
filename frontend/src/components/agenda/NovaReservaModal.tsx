import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Repeat,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { ApiClientError, reservasApi, usuariosApi } from "../../services/api";
import type { Laboratorio, Usuario } from "../../types/api";
import {
  TIME_SLOTS_15M,
  buildMaceioIso,
  formatDuration,
  generateRecurrencePreview,
  getIsoDowFromDateStr,
  getNextValidDayMaceioDateStr,
  parseTimeToMinutes,
} from "../../utils/datetime";
import { Modal } from "../ui/Modal";
import { PgErrorAlert } from "../ui/PgErrorAlert";

export interface NovaReservaPreset {
  laboratorioId?: number;
  dateStr?: string;
  inicioTime?: string;
  fimTime?: string;
}

interface NovaReservaModalProps {
  open: boolean;
  laboratorios: Laboratorio[];
  preset?: NovaReservaPreset | null;
  onClose: () => void;
  onCreated: (summary: { count: number; status: string }) => void;
}

function extractConflictingWeek(error: unknown): number | null {
  if (!(error instanceof ApiClientError)) return null;
  const match = /semana\s+(\d+)\s+de\s+\d+/i.exec(error.payload.error);
  return match ? Number(match[1]) : null;
}

export function NovaReservaModal({
  open,
  laboratorios,
  preset,
  onClose,
  onCreated,
}: NovaReservaModalProps) {
  const { usuario } = useAuth();
  const isTecnico = usuario?.perfil === "tecnico";

  const activeLabs = useMemo(
    () => laboratorios.filter((lab) => lab.ativo),
    [laboratorios]
  );

  const [mode, setMode] = useState<"pontual" | "recorrente">("pontual");
  const [laboratorioId, setLaboratorioId] = useState<number>(0);
  const [targetUsuarioId, setTargetUsuarioId] = useState<string>("");
  const [usuariosList, setUsuariosList] = useState<Usuario[]>([]);
  const [dateStr, setDateStr] = useState(() => getNextValidDayMaceioDateStr());
  const [inicioTime, setInicioTime] = useState("14:00");
  const [fimTime, setFimTime] = useState("16:00");
  const [semanas, setSemanas] = useState(4);
  const [finalidade, setFinalidade] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setMode("pontual");
    setFinalidade("");
    setSemanas(4);
    setTargetUsuarioId("");

    const defaultLab =
      preset?.laboratorioId ?? activeLabs[0]?.id ?? laboratorios[0]?.id ?? 0;
    setLaboratorioId(defaultLab);
    setDateStr(preset?.dateStr ?? getNextValidDayMaceioDateStr());
    setInicioTime(preset?.inicioTime ?? "14:00");
    setFimTime(preset?.fimTime ?? "16:00");

    if (isTecnico) {
      usuariosApi
        .list({ ativo: true, page: 1, pageSize: 100 })
        .then((res) => setUsuariosList(res.data))
        .catch(() => undefined);
    }
  }, [open, preset, activeLabs, laboratorios, isTecnico]);

  const durationMinutes =
    parseTimeToMinutes(fimTime) - parseTimeToMinutes(inicioTime);
  const isSunday = dateStr ? getIsoDowFromDateStr(dateStr) === 7 : false;
  const isDurationValid = durationMinutes >= 45 && durationMinutes <= 180;

  const selectedOwner = useMemo(() => {
    if (!isTecnico || !targetUsuarioId) return usuario;
    return usuariosList.find((u) => u.id === Number(targetUsuarioId)) ?? usuario;
  }, [isTecnico, targetUsuarioId, usuariosList, usuario]);

  const expectedStatus =
    selectedOwner?.perfil === "monitor" ? "pendente" : "confirmada";

  const previewDates = useMemo(
    () => (mode === "recorrente" && dateStr ? generateRecurrencePreview(dateStr, semanas) : []),
    [mode, dateStr, semanas]
  );

  const conflictingWeek = extractConflictingWeek(error);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSunday) {
      setError("Domingos são bloqueados pela janela oficial da UFS (segunda a sábado).");
      return;
    }
    if (!isDurationValid) {
      setError("A duração deve estar entre 45 minutos e 3 horas.");
      return;
    }

    const inicioIso = buildMaceioIso(dateStr, inicioTime);
    const fimIso = buildMaceioIso(dateStr, fimTime);

    setSaving(true);
    try {
      const optionalUser =
        isTecnico && targetUsuarioId ? Number(targetUsuarioId) : undefined;

      if (mode === "recorrente") {
        const res = await reservasApi.createRecorrente({
          laboratorio_id: Number(laboratorioId),
          usuario_id: optionalUser,
          inicio: inicioIso,
          fim: fimIso,
          finalidade: finalidade.trim(),
          semanas,
        });
        onCreated({
          count: res.quantidade_criada,
          status: res.reservas[0]?.status ?? expectedStatus,
        });
      } else {
        const res = await reservasApi.create({
          laboratorio_id: Number(laboratorioId),
          usuario_id: optionalUser,
          inicio: inicioIso,
          fim: fimIso,
          finalidade: finalidade.trim(),
        });
        onCreated({ count: 1, status: res.status });
      }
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
      title="Nova Reserva de Laboratório"
      subtitle="Janela oficial UFS: segunda a sábado, 07:00–22:15 (duração 45 min a 3h)."
      size="lg"
    >
      {/* Abas Pontual / Recorrente */}
      <div
        role="tablist"
        aria-label="Tipo de agendamento"
        className="mb-5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "pontual"}
          onClick={() => {
            setMode("pontual");
            setError(null);
          }}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
            mode === "pontual"
              ? "bg-white text-[#0F3D73] shadow-xs dark:bg-slate-900 dark:text-cyan-400"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          }`}
        >
          <CalendarDays className="h-4 w-4" />
          Pontual (1 data)
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === "recorrente"}
          onClick={() => {
            setMode("recorrente");
            setError(null);
          }}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
            mode === "recorrente"
              ? "bg-white text-[#0F3D73] shadow-xs dark:bg-slate-900 dark:text-cyan-400"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          }`}
        >
          <Repeat className="h-4 w-4" />
          Recorrente Semanal (2–16 sem.)
        </button>
      </div>

      {/* Banner de auto-status do trigger PostgreSQL */}
      <div
        className={`mb-4 flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium ring-1 ${
          expectedStatus === "confirmada"
            ? "bg-emerald-50/80 text-emerald-900 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-900"
            : "bg-amber-50/80 text-amber-900 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900"
        }`}
      >
        {expectedStatus === "confirmada" ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        )}
        <span>
          {expectedStatus === "confirmada"
            ? "Regra automática do PostgreSQL: esta reserva será confirmada imediatamente."
            : "Regra automática do PostgreSQL: solicitações de monitor entram como Pendentes de aprovação."}
        </span>
      </div>

      {error ? <PgErrorAlert error={error} className="mb-4" /> : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="res-lab"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Laboratório <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <select
              id="res-lab"
              required
              value={laboratorioId}
              onChange={(e) => setLaboratorioId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F3D73] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {laboratorios.map((lab) => (
                <option key={lab.id} value={lab.id}>
                  Lab {lab.nome} ({lab.capacidade} lug.)
                  {!lab.ativo ? " — EM MANUTENÇÃO" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="res-data"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {mode === "recorrente" ? "Data da 1ª semana" : "Data da reserva"}{" "}
              <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <input
              id="res-data"
              type="date"
              required
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 font-mono-tabular text-sm text-slate-900 focus:outline-none dark:bg-slate-950 dark:text-white ${
                isSunday
                  ? "border-rose-400 focus:border-rose-500"
                  : "border-slate-300 focus:border-[#0F3D73] dark:border-slate-700"
              }`}
            />
            {isSunday && (
              <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                Domingo bloqueado (selecione entre segunda e sábado).
              </p>
            )}
          </div>
        </div>

        {/* Horários + Duração em tempo real */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="res-inicio"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Início <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <select
              id="res-inicio"
              value={inicioTime}
              onChange={(e) => setInicioTime(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono-tabular text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {TIME_SLOTS_15M.slice(0, -3).map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="res-fim"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Término <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <select
              id="res-fim"
              value={fimTime}
              onChange={(e) => setFimTime(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono-tabular text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {TIME_SLOTS_15M.slice(3).map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Duração
            </span>
            <div
              className={`flex h-[42px] items-center justify-center rounded-xl border px-3 font-mono-tabular text-xs font-semibold ${
                isDurationValid
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
              }`}
            >
              {durationMinutes > 0
                ? `${formatDuration(durationMinutes)} ${
                    isDurationValid ? "• válida" : "(45m–3h)"
                  }`
                : "Horário inválido"}
            </div>
          </div>
        </div>

        {/* Agendar em nome de (somente técnico) */}
        {isTecnico && usuariosList.length > 0 && (
          <div>
            <label
              htmlFor="res-owner"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Agendar em nome de{" "}
              <span className="text-xs font-normal text-slate-400">
                (opcional — padrão: você mesmo)
              </span>
            </label>
            <select
              id="res-owner"
              value={targetUsuarioId}
              onChange={(e) => setTargetUsuarioId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="">Eu mesmo ({usuario?.nome})</option>
              {usuariosList
                .filter((u) => u.id !== usuario?.id)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome} ({u.perfil} • {u.matricula})
                  </option>
                ))}
            </select>
          </div>
        )}

        {/* Recorrência 2 a 16 semanas + prévia */}
        {mode === "recorrente" && (
          <div className="rounded-xl border border-cyan-200/80 bg-cyan-50/40 p-4 dark:border-cyan-900/60 dark:bg-cyan-950/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="res-semanas"
                className="text-sm font-semibold text-slate-900 dark:text-white"
              >
                Quantidade de semanas consecutivas:{" "}
                <span className="font-mono-tabular text-[#0F3D73] dark:text-cyan-400">
                  {semanas} semanas
                </span>
              </label>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-800 dark:text-cyan-300">
                <Info className="h-3.5 w-3.5" />
                Transação atômica (tudo ou nada no Postgres)
              </span>
            </div>

            <input
              id="res-semanas"
              type="range"
              min={2}
              max={16}
              value={semanas}
              onChange={(e) => setSemanas(Number(e.target.value))}
              className="mt-3 w-full cursor-pointer"
            />
            <div className="mt-1 flex justify-between font-mono-tabular text-[11px] text-slate-400">
              <span>2 sem.</span>
              <span>8 sem.</span>
              <span>16 sem. (semestre)</span>
            </div>

            <div className="mt-3 max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
              <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Prévia das {previewDates.length} ocorrências ({inicioTime}–{fimTime})
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {previewDates.map((item) => {
                  const isConflict = conflictingWeek === item.semana;
                  return (
                    <div
                      key={item.semana}
                      className={`flex items-center justify-between rounded-md px-2 py-1 font-mono-tabular text-xs ${
                        isConflict
                          ? "bg-rose-100 font-bold text-rose-800 ring-1 ring-rose-300 dark:bg-rose-950 dark:text-rose-200 dark:ring-rose-700"
                          : "bg-slate-50 text-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
                      }`}
                    >
                      <span>
                        #{item.semana} · {item.label}
                      </span>
                      {isConflict && (
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase">
                          <AlertTriangle className="h-3 w-3" />
                          Conflito
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="res-finalidade"
            className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Finalidade / Disciplina <span aria-hidden="true" className="text-rose-500">*</span>
          </label>
          <input
            id="res-finalidade"
            type="text"
            required
            minLength={3}
            maxLength={200}
            value={finalidade}
            onChange={(e) => setFinalidade(e.target.value)}
            placeholder="Ex.: Aula prática de Engenharia de Dados — Turma T01"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D73] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#0B2545] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "recorrente"
              ? `Criar série (${semanas} semanas)`
              : "Confirmar agendamento"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
