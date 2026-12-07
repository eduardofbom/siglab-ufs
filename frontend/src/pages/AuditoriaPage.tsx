import {
  ArrowRight,
  History,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AuditoriaDrawer } from "../components/auditoria/AuditoriaDrawer";
import { EmptyState } from "../components/ui/EmptyState";
import { Pagination } from "../components/ui/Pagination";
import { PgErrorAlert } from "../components/ui/PgErrorAlert";
import { TableSkeleton } from "../components/ui/Skeleton";
import { AcaoLogBadge } from "../components/ui/StatusBadge";
import { auditoriaApi, laboratoriosApi, usuariosApi } from "../services/api";
import type {
  Laboratorio,
  LogReservaItem,
  PaginationMeta,
  TipoEventoLog,
  Usuario,
} from "../types/api";
import {
  buildMaceioIso,
  formatDateBr,
  formatDateTimeBr,
  formatTimeRange,
} from "../utils/datetime";

export function AuditoriaPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [laboratorios, setLaboratorios] = useState<Laboratorio[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);

  const [reservaIdFilter, setReservaIdFilter] = useState(
    () => searchParams.get("reserva_id") ?? ""
  );
  const [labFilter, setLabFilter] = useState("");
  const [autorFilter, setAutorFilter] = useState("");
  const [acaoFilter, setAcaoFilter] = useState<"" | TipoEventoLog>("");
  const [deDate, setDeDate] = useState("");
  const [ateDate, setAteDate] = useState("");
  const [page, setPage] = useState(1);

  const [logs, setLogs] = useState<LogReservaItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    totalItems: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [drawerReservaId, setDrawerReservaId] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([
      laboratoriosApi.list({ page: 1, pageSize: 100 }),
      usuariosApi.list({ page: 1, pageSize: 100 }),
    ])
      .then(([labsRes, usersRes]) => {
        setLaboratorios(labsRes.data);
        setUsuarios(usersRes.data);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const paramReserva = searchParams.get("reserva_id") ?? "";
    setReservaIdFilter((prev) => (prev === paramReserva ? prev : paramReserva));
  }, [searchParams]);

  const loadAuditoria = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const parsedReservaId = reservaIdFilter.trim()
        ? Number(reservaIdFilter.trim())
        : undefined;

      const res = await auditoriaApi.list({
        reserva_id:
          parsedReservaId && !Number.isNaN(parsedReservaId)
            ? parsedReservaId
            : undefined,
        laboratorio_id: labFilter ? Number(labFilter) : undefined,
        alterado_por: autorFilter ? Number(autorFilter) : undefined,
        acao: acaoFilter || undefined,
        de: deDate ? buildMaceioIso(deDate, "00:00:00") : undefined,
        ate: ateDate ? buildMaceioIso(ateDate, "23:59:59") : undefined,
        page,
        pageSize: 20,
      });
      setLogs(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [reservaIdFilter, labFilter, autorFilter, acaoFilter, deDate, ateDate, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAuditoria();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadAuditoria]);

  const handleReset = () => {
    setReservaIdFilter("");
    setLabFilter("");
    setAutorFilter("");
    setAcaoFilter("");
    setDeDate("");
    setAteDate("");
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="space-y-5">
      {/* Selo Append-Only */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-200/80 bg-cyan-50/70 px-4 py-3 text-xs font-medium text-cyan-950 dark:border-cyan-900/60 dark:bg-cyan-950/30 dark:text-cyan-100">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#0891B2] dark:text-cyan-400" />
          <span>
            <strong>Trilha imutável (append-only):</strong> qualquer tentativa de{" "}
            <code className="font-mono">UPDATE</code> ou{" "}
            <code className="font-mono">DELETE</code> em{" "}
            <code className="font-mono">log_reservas</code> é bloqueada por trigger no PostgreSQL (<code className="font-mono">P0001</code>).
          </span>
        </div>
        <span className="font-mono-tabular text-[11px] text-cyan-700 dark:text-cyan-300">
          {pagination.totalItems} evento(s)
        </span>
      </div>

      {/* Filtros */}
      <search className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label
            htmlFor="audit-res-id"
            className="mb-1 block text-xs font-semibold text-slate-500"
          >
            Reserva #ID
          </label>
          <input
            id="audit-res-id"
            type="number"
            min={1}
            value={reservaIdFilter}
            onChange={(e) => {
              setReservaIdFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Ex.: 42"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label
            htmlFor="audit-lab"
            className="mb-1 block text-xs font-semibold text-slate-500"
          >
            Laboratório
          </label>
          <select
            id="audit-lab"
            value={labFilter}
            onChange={(e) => {
              setLabFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">Todos</option>
            {laboratorios.map((lab) => (
              <option key={lab.id} value={lab.id}>
                Lab {lab.nome}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="audit-acao"
            className="mb-1 block text-xs font-semibold text-slate-500"
          >
            Ação
          </label>
          <select
            id="audit-acao"
            value={acaoFilter}
            onChange={(e) => {
              setAcaoFilter(e.target.value as "" | TipoEventoLog);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">Todas</option>
            <option value="criacao">Criação</option>
            <option value="mudanca_status">Mudança de Status</option>
            <option value="reagendamento">Reagendamento</option>
            <option value="cancelamento">Cancelamento</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="audit-autor"
            className="mb-1 block text-xs font-semibold text-slate-500"
          >
            Autor
          </label>
          <select
            id="audit-autor"
            value={autorFilter}
            onChange={(e) => {
              setAutorFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">Todos</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="audit-de"
            className="mb-1 block text-xs font-semibold text-slate-500"
          >
            De
          </label>
          <input
            id="audit-de"
            type="date"
            value={deDate}
            onChange={(e) => {
              setDeDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label
              htmlFor="audit-ate"
              className="mb-1 block text-xs font-semibold text-slate-500"
            >
              Até
            </label>
            <input
              id="audit-ate"
              type="date"
              value={ateDate}
              onChange={(e) => {
                setAteDate(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <button
            type="button"
            onClick={handleReset}
            title="Limpar filtros"
            aria-label="Limpar filtros"
            className="inline-flex h-[38px] items-center justify-center rounded-xl border border-slate-200 px-3 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </search>

      {error ? <PgErrorAlert error={error} /> : null}

      {/* Tabela com Diff Antes -> Depois */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <TableSkeleton rows={8} cols={6} />
        ) : logs.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={History}
              title="Nenhum registro de auditoria encontrado"
              description="Nenhum evento em log_reservas corresponde aos filtros selecionados."
            />
          </div>
        ) : (
          <>
            <div
              tabIndex={0}
              role="region"
              aria-label="Tabela global de auditoria"
              className="overflow-x-auto"
            >
              <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:bg-slate-950/70 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="px-4 py-3">Data/Hora</th>
                    <th className="px-4 py-3">Reserva / Lab</th>
                    <th className="px-4 py-3">Ação</th>
                    <th className="px-4 py-3">Alteração (Antes → Depois)</th>
                    <th className="px-4 py-3">Autor / Motivo</th>
                    <th className="px-4 py-3 text-right">Timeline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {logs.map((log) => (
                    <tr
                      key={log.id}
                      className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5 align-top font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
                        <span className="block font-semibold text-slate-900 dark:text-white">
                          {formatDateTimeBr(log.alterado_em)}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          log #{log.id}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                          Reserva #{log.reserva_id}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                          Lab {log.laboratorio_nome ?? "—"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <AcaoLogBadge acao={log.acao} />
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {log.status_anterior && (
                            <>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {log.status_anterior}
                              </span>
                              <ArrowRight className="h-3 w-3 text-slate-400" />
                            </>
                          )}
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                            {log.status_novo}
                          </span>
                        </div>

                        {log.acao === "reagendamento" &&
                          log.laboratorio_anterior_id &&
                          log.laboratorio_novo_id &&
                          log.laboratorio_anterior_id !== log.laboratorio_novo_id && (
                            <p className="mt-1 font-mono-tabular text-[11px] font-semibold text-cyan-800 dark:text-cyan-300">
                              Sala:{" "}
                              {laboratorios.find((l) => l.id === log.laboratorio_anterior_id)
                                ?.nome ?? `#${log.laboratorio_anterior_id}`}{" "}
                              →{" "}
                              {laboratorios.find((l) => l.id === log.laboratorio_novo_id)
                                ?.nome ?? `#${log.laboratorio_novo_id}`}
                            </p>
                          )}

                        {log.acao === "reagendamento" &&
                          log.periodo_anterior_inicio &&
                          log.periodo_anterior_fim &&
                          log.periodo_novo_inicio &&
                          log.periodo_novo_fim && (
                            <p className="mt-1.5 font-mono-tabular text-[11px] text-amber-800 dark:text-amber-300">
                              <span className="line-through opacity-75">
                                {formatDateBr(log.periodo_anterior_inicio)}{" "}
                                {formatTimeRange(
                                  log.periodo_anterior_inicio,
                                  log.periodo_anterior_fim
                                )}
                              </span>
                              {" → "}
                              <strong>
                                {formatDateBr(log.periodo_novo_inicio)}{" "}
                                {formatTimeRange(
                                  log.periodo_novo_inicio,
                                  log.periodo_novo_fim
                                )}
                              </strong>
                            </p>
                          )}

                        {log.acao === "criacao" &&
                          log.periodo_novo_inicio &&
                          log.periodo_novo_fim && (
                            <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              {formatDateBr(log.periodo_novo_inicio)}{" "}
                              {formatTimeRange(
                                log.periodo_novo_inicio,
                                log.periodo_novo_fim
                              )}
                            </p>
                          )}
                      </td>

                      <td className="max-w-xs px-4 py-3.5 align-top text-xs">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          {log.alterado_por_nome ?? "Sistema"}
                        </p>
                        {log.motivo && (
                          <p className="mt-1 text-slate-500 italic dark:text-slate-400">
                            “{log.motivo}”
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top text-right">
                        <button
                          type="button"
                          onClick={() => setDrawerReservaId(log.reserva_id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <History className="h-3.5 w-3.5" />
                          Timeline
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </div>

      <AuditoriaDrawer
        reserva={null}
        reservaId={drawerReservaId}
        open={drawerReservaId !== null}
        onClose={() => setDrawerReservaId(null)}
      />
    </div>
  );
}
