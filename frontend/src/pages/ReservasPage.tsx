import {
  Ban,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  History,
  Plus,
  Search,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { NovaReservaModal } from "../components/agenda/NovaReservaModal";
import {
  AprovarReservaModal,
  CancelarReservaModal,
  ReagendarReservaModal,
} from "../components/agenda/ReservaActionModals";
import { AuditoriaDrawer } from "../components/auditoria/AuditoriaDrawer";
import { EmptyState } from "../components/ui/EmptyState";
import { Pagination } from "../components/ui/Pagination";
import { PgErrorAlert } from "../components/ui/PgErrorAlert";
import { TableSkeleton } from "../components/ui/Skeleton";
import {
  PerfilBadge,
  RecorrenciaBadge,
  StatusReservaBadge,
} from "../components/ui/StatusBadge";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { laboratoriosApi, reservasApi } from "../services/api";
import type {
  Laboratorio,
  PaginationMeta,
  ReservaItem,
  StatusReserva,
} from "../types/api";
import {
  formatDateBr,
  formatDuration,
  formatTimeRange,
  isFutureIso,
} from "../utils/datetime";

type TabKey = "todas" | "minhas" | "pendentes";

export function ReservasPage() {
  const { usuario, pendingCount, refreshPendingCount } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canApproveRole =
    usuario?.perfil === "tecnico" || usuario?.perfil === "professor";

  const initialTab = (): TabKey => {
    const param = searchParams.get("aba");
    if (param === "pendentes" && canApproveRole) return "pendentes";
    if (param === "minhas") return "minhas";
    return "todas";
  };

  const [tab, setTab] = useState<TabKey>(initialTab);

  useEffect(() => {
    const param = searchParams.get("aba");
    const next: TabKey =
      param === "pendentes" && canApproveRole
        ? "pendentes"
        : param === "minhas"
        ? "minhas"
        : "todas";
    setTab((prev) => (prev === next ? prev : next));
  }, [searchParams, canApproveRole]);
  const [laboratorios, setLaboratorios] = useState<Laboratorio[]>([]);
  const [labFilter, setLabFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"" | StatusReserva>("");
  const [busca, setBusca] = useState("");
  const [page, setPage] = useState(1);

  const [reservas, setReservas] = useState<ReservaItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    totalItems: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [novaOpen, setNovaOpen] = useState(false);
  const [approveTarget, setApproveTarget] = useState<ReservaItem | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<ReservaItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ReservaItem | null>(null);
  const [auditTarget, setAuditTarget] = useState<ReservaItem | null>(null);

  useEffect(() => {
    laboratoriosApi
      .list({ page: 1, pageSize: 100 })
      .then((res) => setLaboratorios(res.data))
      .catch(() => undefined);
  }, []);

  const loadReservas = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await reservasApi.list({
        laboratorio_id: labFilter ? Number(labFilter) : undefined,
        usuario_id: tab === "minhas" ? usuario?.id : undefined,
        status:
          tab === "pendentes"
            ? "pendente"
            : statusFilter || undefined,
        busca: busca.trim() || undefined,
        incluir_canceladas: true,
        page,
        pageSize: 20,
      });
      setReservas(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [labFilter, tab, usuario?.id, statusFilter, busca, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReservas();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadReservas]);

  const handleChangeTab = (next: TabKey) => {
    setTab(next);
    setPage(1);
    if (next === "todas") {
      setSearchParams({});
    } else {
      setSearchParams({ aba: next });
    }
  };

  const handleRefreshAll = () => {
    void loadReservas();
    void refreshPendingCount();
  };

  return (
    <div className="space-y-5">
      {/* Abas Operacionais + CTA Nova Reserva */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Visualização de reservas"
          className="inline-flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "todas"}
            onClick={() => handleChangeTab("todas")}
            className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              tab === "todas"
                ? "bg-[#0F3D73] text-white dark:bg-blue-600"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            Todas
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "minhas"}
            onClick={() => handleChangeTab("minhas")}
            className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              tab === "minhas"
                ? "bg-[#0F3D73] text-white dark:bg-blue-600"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            Minhas Reservas
          </button>

          {canApproveRole && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === "pendentes"}
              onClick={() => handleChangeTab("pendentes")}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                tab === "pendentes"
                  ? "bg-amber-500 text-slate-950"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              Pendências de Aprovação
              {pendingCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono-tabular text-xs font-bold ${
                    tab === "pendentes"
                      ? "bg-slate-950/15 text-slate-950"
                      : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                  }`}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setNovaOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B2545] dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" />
          Nova Reserva
        </button>
      </div>

      {/* Filtros */}
      <search className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <label htmlFor="res-busca" className="sr-only">
            Buscar reservas por finalidade, solicitante ou laboratório
          </label>
          <input
            id="res-busca"
            type="search"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar finalidade, docente ou lab..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F3D73] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <select
          aria-label="Filtrar por laboratório"
          value={labFilter}
          onChange={(e) => {
            setLabFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          <option value="">Todos os laboratórios</option>
          {laboratorios.map((lab) => (
            <option key={lab.id} value={lab.id}>
              Lab {lab.nome}
            </option>
          ))}
        </select>

        {tab !== "pendentes" && (
          <select
            aria-label="Filtrar por status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "" | StatusReserva);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">Todos os status</option>
            <option value="confirmada">Confirmada</option>
            <option value="pendente">Pendente</option>
            <option value="cancelada">Cancelada</option>
          </select>
        )}
      </search>

      {error ? <PgErrorAlert error={error} /> : null}

      {/* Tabela Paginada de Reservas */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : reservas.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ClipboardList}
              title={
                tab === "pendentes"
                  ? "Nenhuma pendência aguardando aprovação"
                  : "Nenhuma reserva encontrada"
              }
              description={
                tab === "pendentes"
                  ? "Todas as solicitações de monitores já foram analisadas."
                  : "Ajuste os filtros ou clique em Nova Reserva para agendar um laboratório."
              }
            />
          </div>
        ) : (
          <>
            <div
              tabIndex={0}
              role="region"
              aria-label="Tabela de reservas"
              className="overflow-x-auto"
            >
              <table className="w-full min-w-[920px] border-collapse text-left text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:bg-slate-950/70 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="px-4 py-3">Lab / Data</th>
                    <th className="px-4 py-3">Finalidade</th>
                    <th className="px-4 py-3">Solicitante</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reservas.map((r) => {
                    const future = isFutureIso(r.inicio);
                    const isOwnerOrTecnico =
                      usuario?.perfil === "tecnico" || usuario?.id === r.usuario_id;
                    const canApprove =
                      future && r.status === "pendente" && canApproveRole;
                    const canModify =
                      future && r.status !== "cancelada" && isOwnerOrTecnico;

                    return (
                      <tr
                        key={r.id}
                        className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3.5 align-top">
                          <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-slate-900 dark:text-white">
                              Lab {r.laboratorio_nome}
                            </span>
                            <span className="font-mono-tabular text-xs text-slate-400">
                              #{r.id}
                            </span>
                            {r.grupo_recorrencia_id && <RecorrenciaBadge />}
                          </div>
                          <p className="mt-1 font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
                            {formatDateBr(r.inicio)} ·{" "}
                            {formatTimeRange(r.inicio, r.fim)} (
                            {formatDuration(r.duracao_minutos)})
                          </p>
                        </td>

                        <td className="max-w-xs px-4 py-3.5 align-top">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {r.finalidade}
                          </p>
                          {r.motivo_cancelamento && (
                            <p className="mt-1 text-xs text-rose-600 italic dark:text-rose-400">
                              Motivo: {r.motivo_cancelamento}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {r.usuario_nome}
                          </p>
                          <div className="mt-1">
                            <PerfilBadge perfil={r.usuario_perfil} />
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <StatusReservaBadge status={r.status} />
                          {!future && (
                            <span className="mt-1 block text-[11px] text-slate-400">
                              Passada
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 align-top text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {canApprove && (
                              <button
                                type="button"
                                onClick={() => setApproveTarget(r)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Aprovar
                              </button>
                            )}
                            {canModify && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setRescheduleTarget(r)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                                >
                                  <CalendarClock className="h-3.5 w-3.5" />
                                  Reagendar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCancelTarget(r)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300"
                                >
                                  <Ban className="h-3.5 w-3.5" />
                                  Cancelar
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setAuditTarget(r)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <History className="h-3.5 w-3.5" />
                              Histórico
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Modais */}
      <NovaReservaModal
        open={novaOpen}
        laboratorios={laboratorios}
        onClose={() => setNovaOpen(false)}
        onCreated={({ count, status }) => {
          showToast({
            variant: "success",
            title:
              count > 1
                ? `Série recorrente criada (${count} semanas)`
                : "Reserva criada com sucesso",
            description: `Status inicial: ${status}.`,
          });
          handleRefreshAll();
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
            description: "Status alterado para confirmada.",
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
                ? "Voltou para status pendente de aprovação."
                : "Novo horário atualizado.",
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
                ? `${count} ocorrências da série foram canceladas`
                : "Reserva cancelada",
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
