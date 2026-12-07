import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  Search,
  Wrench,
  XCircle,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { reservasApi } from "../../services/api";
import type { DisponibilidadeResponse } from "../../types/api";
import {
  TIME_SLOTS_15M,
  buildMaceioIso,
  getNextValidDayMaceioDateStr,
  parseTimeToMinutes,
} from "../../utils/datetime";
import { PgErrorAlert } from "../ui/PgErrorAlert";
import { TipoLabBadge } from "../ui/StatusBadge";

interface DisponibilidadePanelProps {
  onSelectSlot: (preset: {
    laboratorioId: number;
    dateStr: string;
    inicioTime: string;
    fimTime: string;
  }) => void;
}

export function DisponibilidadePanel({ onSelectSlot }: DisponibilidadePanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [dateStr, setDateStr] = useState(() => getNextValidDayMaceioDateStr());
  const [inicioTime, setInicioTime] = useState("14:00");
  const [fimTime, setFimTime] = useState("16:00");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<DisponibilidadeResponse | null>(null);

  const handleCheck = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (parseTimeToMinutes(fimTime) <= parseTimeToMinutes(inicioTime)) {
      setError("O horário de término deve ser posterior ao início.");
      return;
    }

    setLoading(true);
    try {
      const res = await reservasApi.disponibilidade(
        buildMaceioIso(dateStr, inicioTime),
        buildMaceioIso(dateStr, fimTime)
      );
      setResult(res);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-50 text-[#0891B2] dark:bg-cyan-950/60 dark:text-cyan-400">
            <Search className="h-4 w-4" />
          </div>
          <div>
            <span className="block text-sm font-bold text-slate-900 dark:text-white">
              Consultar Disponibilidade Rápida
            </span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              Verifica todos os laboratórios no PostgreSQL via operador <code className="font-mono">&&</code> em <code className="font-mono">TSTZRANGE</code>
            </span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {expanded ? "Recolher" : "Expandir"}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <form
            onSubmit={handleCheck}
            className="flex flex-wrap items-end gap-3"
          >
            <div>
              <label
                htmlFor="disp-date"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Data
              </label>
              <input
                id="disp-date"
                type="date"
                required
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="disp-inicio"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Início
              </label>
              <select
                id="disp-inicio"
                value={inicioTime}
                onChange={(e) => setInicioTime(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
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
                htmlFor="disp-fim"
                className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Fim
              </label>
              <select
                id="disp-fim"
                value={fimTime}
                onChange={(e) => setFimTime(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {TIME_SLOTS_15M.slice(3).map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0891B2] px-4 py-2 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Verificar
            </button>
          </form>

          {error ? <PgErrorAlert error={error} className="mt-4" /> : null}

          {result && (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {result.laboratorios.map((lab) => (
                <div
                  key={lab.id}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                    lab.disponivel
                      ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20"
                      : "border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        Lab {lab.nome}
                      </span>
                      {lab.disponivel ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Livre
                        </span>
                      ) : !lab.ativo ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                          <Wrench className="h-3.5 w-3.5" />
                          Manutenção
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-400">
                          <XCircle className="h-3.5 w-3.5" />
                          Ocupado
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex items-center gap-2">
                      <TipoLabBadge tipo={lab.tipo} />
                      <span className="font-mono-tabular text-xs text-slate-500">
                        {lab.capacidade} lug.
                      </span>
                    </div>

                    {lab.motivo && (
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                        {lab.motivo}
                      </p>
                    )}
                  </div>

                  {lab.disponivel && (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectSlot({
                          laboratorioId: lab.id,
                          dateStr,
                          inicioTime,
                          fimTime,
                        })
                      }
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F3D73] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0B2545] dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Reservar este lab
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
