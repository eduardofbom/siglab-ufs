import { Edit3, Plus, Search, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "../components/ui/EmptyState";
import { Pagination } from "../components/ui/Pagination";
import { PgErrorAlert } from "../components/ui/PgErrorAlert";
import { TableSkeleton } from "../components/ui/Skeleton";
import { AtivoBadge, PerfilBadge } from "../components/ui/StatusBadge";
import { UsuarioModal } from "../components/usuarios/UsuarioModal";
import { useToast } from "../contexts/ToastContext";
import { usuariosApi } from "../services/api";
import type { PaginationMeta, PerfilUsuario, Usuario } from "../types/api";
import { formatDateBr } from "../utils/datetime";

export function UsuariosPage() {
  const { showToast } = useToast();

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    totalItems: 0,
    totalPages: 0,
  });
  const [busca, setBusca] = useState("");
  const [perfilFilter, setPerfilFilter] = useState<"" | PerfilUsuario>("");
  const [ativoFilter, setAtivoFilter] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Usuario | null>(null);

  const loadUsuarios = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await usuariosApi.list({
        busca: busca.trim() || undefined,
        perfil: perfilFilter || undefined,
        ativo: ativoFilter === "" ? undefined : ativoFilter === "true",
        page,
        pageSize: 20,
      });
      setUsuarios(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [busca, perfilFilter, ativoFilter, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsuarios();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadUsuarios]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <search className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <label htmlFor="search-users" className="sr-only">
              Buscar usuários por nome, matrícula ou e-mail
            </label>
            <input
              id="search-users"
              type="search"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar nome, matrícula ou e-mail..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F3D73] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <select
            aria-label="Filtrar por perfil"
            value={perfilFilter}
            onChange={(e) => {
              setPerfilFilter(e.target.value as "" | PerfilUsuario);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">Todos os perfis</option>
            <option value="tecnico">Técnico</option>
            <option value="professor">Professor</option>
            <option value="monitor">Monitor</option>
          </select>

          <select
            aria-label="Filtrar por status"
            value={ativoFilter}
            onChange={(e) => {
              setAtivoFilter(e.target.value as "" | "true" | "false");
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="">Todos os status</option>
            <option value="true">Ativos</option>
            <option value="false">Inativos</option>
          </select>
        </search>

        <button
          type="button"
          onClick={() => {
            setEditingUser(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D73] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B2545] dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" />
          Novo Usuário
        </button>
      </div>

      {error ? <PgErrorAlert error={error} /> : null}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : usuarios.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="Nenhum usuário encontrado"
              description="Nenhum registro corresponde aos filtros informados."
            />
          </div>
        ) : (
          <>
            <div
              tabIndex={0}
              role="region"
              aria-label="Tabela de usuários cadastrados"
              className="overflow-x-auto"
            >
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:bg-slate-950/70 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="px-4 py-3">Usuário</th>
                    <th className="px-4 py-3">Matrícula</th>
                    <th className="px-4 py-3">Perfil</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Cadastro</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {usuarios.map((u) => (
                    <tr
                      key={u.id}
                      className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {u.nome}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {u.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                        {u.matricula}
                      </td>
                      <td className="px-4 py-3.5">
                        <PerfilBadge perfil={u.perfil} />
                      </td>
                      <td className="px-4 py-3.5">
                        <AtivoBadge ativo={u.ativo} />
                      </td>
                      <td className="px-4 py-3.5 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                        {formatDateBr(u.criado_em)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUser(u);
                            setModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Editar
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

      <UsuarioModal
        open={modalOpen}
        usuario={editingUser}
        onClose={() => setModalOpen(false)}
        onSaved={(saved) => {
          showToast({
            variant: "success",
            title: editingUser
              ? `Usuário ${saved.nome} atualizado`
              : `Usuário ${saved.nome} criado com sucesso`,
            description: "Sincronizado com o Supabase Auth.",
          });
          void loadUsuarios();
        }}
      />
    </div>
  );
}
