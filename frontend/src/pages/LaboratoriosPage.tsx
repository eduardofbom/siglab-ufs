import {
  Building2,
  CalendarDays,
  Edit3,
  Plus,
  Power,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LaboratorioModal } from "../components/laboratorios/LaboratorioModal";
import { EmptyState } from "../components/ui/EmptyState";
import { Pagination } from "../components/ui/Pagination";
import { PgErrorAlert } from "../components/ui/PgErrorAlert";
import { SkeletonBlock } from "../components/ui/Skeleton";
import { AtivoBadge, TipoLabBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { laboratoriosApi } from "../services/api";
import type { Laboratorio, PaginationMeta, TipoLaboratorio } from "../types/api";
import { formatDateBr } from "../utils/datetime";

export function LaboratoriosPage() {
  const { usuario } = useAuth();
  const { showToast } = useToast();
  const isTecnico = usuario?.perfil === "tecnico";

  const [labs, setLabs] = useState<Laboratorio[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    totalItems: 0,
    totalPages: 0,
  });
  const [tipoFilter, setTipoFilter] = useState<"" | TipoLaboratorio>("");
  const [ativoFilter, setAtivoFilter] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLab, setEditingLab] = useState<Laboratorio | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const loadLabs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await laboratoriosApi.list({
        tipo: tipoFilter || undefined,
        ativo: ativoFilter === "" ? undefined : ativoFilter === "true",
        page,
        pageSize: 20,
      });
      setLabs(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [tipoFilter, ativoFilter, page]);

  useEffect(() => {
    void loadLabs();
  }, [loadLabs]);

  const handleToggleAtivo = async (lab: Laboratorio) => {
    setTogglingId(lab.id);
    try {
      const updated = await laboratoriosApi.update(lab.id, { ativo: !lab.ativo });
      showToast({
        variant: "success",
        title: `Laboratório ${updated.nome} ${
          updated.ativo ? "reativado" : "colocado em manutenção"
        }`,
        description: updated.ativo
          ? "Já aceita novos agendamentos."
          : "Trigger do PostgreSQL bloqueará novas reservas enquanto inativo.",
      });
      await loadLabs();
    } catch (err) {
      showToast({
        variant: "error",
        title: "Erro ao atualizar status",
        description: err instanceof Error ? err.message : "Tente novamente.",
      });
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Barra de filtros e ação */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <search className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="filter-lab-tipo" className="sr-only">
              Filtrar por tipo
            </label>
            <select
              id="filter-lab-tipo"
              value={tipoFilter}
              onChange={(e) => {
                setTipoFilter(e.target.value as "" | TipoLaboratorio);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="">Todos os tipos</option>
              <option value="informatica">Informática</option>
              <option value="hardware">Hardware</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-lab-ativo" className="sr-only">
              Filtrar por disponibilidade operacional
            </label>
            <select
              id="filter-lab-ativo"
              value={ativoFilter}
              onChange={(e) => {
                setAtivoFilter(e.target.value as "" | "true" | "false");
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="">Todos os status</option>
              <option value="true">Somente ativos</option>
              <option value="false">Em manutenção</option>
            </select>
          </div>
        </search>

        {isTecnico ? (
          <button
            type="button"
            onClick={() => {
              setEditingLab(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B2545] dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-4 w-4" />
            Novo Laboratório
          </button>
        ) : (
          <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Modo consulta • Alterações restritas a Técnicos
          </span>
        )}
      </div>

      {error ? <PgErrorAlert error={error} /> : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <SkeletonBlock key={idx} className="h-48 w-full rounded-xl" />
          ))}
        </div>
      ) : labs.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Nenhum laboratório encontrado"
          description="Ajuste os filtros aplicados ou cadastre um novo laboratório acadêmico."
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {labs.map((lab) => (
              <article
                key={lab.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-xs transition hover:shadow-md dark:bg-slate-900 ${
                  lab.ativo
                    ? "border-slate-200 dark:border-slate-800"
                    : "border-amber-200/80 bg-amber-50/20 dark:border-amber-900/50"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                        Lab {lab.nome}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Atualizado em {formatDateBr(lab.atualizado_em)}
                      </p>
                    </div>
                    <AtivoBadge ativo={lab.ativo} inactiveLabel="Manutenção" />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <TipoLabBadge tipo={lab.tipo} />
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono-tabular text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      <Users className="h-3 w-3" />
                      {lab.capacidade} lugares
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                  <Link
                    to={`/agenda?laboratorio_id=${lab.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D73] hover:underline dark:text-cyan-400"
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    Ver agenda
                  </Link>

                  {isTecnico && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLab(lab);
                          setModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={togglingId === lab.id}
                        onClick={() => void handleToggleAtivo(lab)}
                        title={
                          lab.ativo
                            ? "Colocar laboratório em manutenção"
                            : "Reativar laboratório"
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                          lab.ativo
                            ? "bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300"
                            : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" />
                        {lab.ativo ? "Manutenção" : "Ativar"}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <Pagination pagination={pagination} onPageChange={setPage} />
          </div>
        </div>
      )}

      <LaboratorioModal
        open={modalOpen}
        laboratorio={editingLab}
        onClose={() => setModalOpen(false)}
        onSaved={(saved) => {
          showToast({
            variant: "success",
            title: editingLab
              ? `Laboratório ${saved.nome} atualizado`
              : `Laboratório ${saved.nome} cadastrado`,
          });
          void loadLabs();
        }}
      />
    </div>
  );
}
