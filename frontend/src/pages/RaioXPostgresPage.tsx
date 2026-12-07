import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  Repeat,
  Search,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState } from "../components/ui/EmptyState";
import { PgErrorAlert } from "../components/ui/PgErrorAlert";
import { SkeletonBlock } from "../components/ui/Skeleton";
import { AcaoLogBadge } from "../components/ui/StatusBadge";
import { useToast } from "../contexts/ToastContext";
import { auditoriaApi, xrayApi } from "../services/api";
import type {
  LogReservaItem,
  SimulacaoConflitoResponse,
  SimulacaoImutabilidadeResponse,
  SimulacaoRecorrenciaRollbackResponse,
  XrayCategoria,
  XrayMetadataItem,
} from "../types/api";
import { formatDateTimeBr } from "../utils/datetime";

const CATEGORY_TABS: Array<{ key: XrayCategoria; label: string }> = [
  { key: "constraint", label: "Constraints" },
  { key: "trigger", label: "Triggers" },
  { key: "funcao", label: "Funções PL/pgSQL" },
  { key: "view", label: "Views SQL" },
];

export function RaioXPostgresPage() {
  const { showToast } = useToast();

  // Bloco 1: 3 Simuladores ao Vivo
  const [simConflictLoading, setSimConflictLoading] = useState(false);
  const [simConflictResult, setSimConflictResult] =
    useState<SimulacaoConflitoResponse | null>(null);

  const [simRecLoading, setSimRecLoading] = useState(false);
  const [simRecResult, setSimRecResult] =
    useState<SimulacaoRecorrenciaRollbackResponse | null>(null);

  const [simLogLoading, setSimLogLoading] = useState(false);
  const [simLogResult, setSimLogResult] =
    useState<SimulacaoImutabilidadeResponse | null>(null);

  const [simError, setSimError] = useState<unknown>(null);

  // Bloco 2: Catálogo SQL Real
  const [metadata, setMetadata] = useState<XrayMetadataItem[]>([]);
  const [metaLoading, setMetaLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<XrayCategoria>("constraint");
  const [sqlFilter, setSqlFilter] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Bloco 3: Feed ao Vivo (top 15)
  const [feedLogs, setFeedLogs] = useState<LogReservaItem[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState<unknown>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const loadMetadata = useCallback(async () => {
    setMetaLoading(true);
    try {
      const res = await xrayApi.metadata();
      setMetadata(res.items);
    } catch (err) {
      setSimError(err);
    } finally {
      setMetaLoading(false);
    }
  }, []);

  const loadFeed = useCallback(async (silent = false) => {
    setFeedLoading(true);
    if (!silent) setFeedError(null);
    try {
      const res = await auditoriaApi.list({ page: 1, pageSize: 15 });
      setFeedLogs(res.data);
      setFeedError(null);
    } catch (err) {
      if (!silent) setFeedError(err);
    } finally {
      setFeedLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMetadata();
    void loadFeed(false);
  }, [loadMetadata, loadFeed]);

  // Auto-refresh opcional (10s) pausado quando a aba está oculta
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadFeed(true);
      }
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [autoRefresh, loadFeed]);

  const handleRunConflict = async () => {
    setSimError(null);
    setSimConflictLoading(true);
    try {
      const res = await xrayApi.simularConflito();
      setSimConflictResult(res);
      showToast({
        variant: "success",
        title: `Bloqueio real capturado: SQLSTATE ${res.pgCode}`,
        description: `Constraint ${res.constraint} impediu sobreposição (0 linhas alteradas).`,
      });
    } catch (err) {
      setSimError(err);
    } finally {
      setSimConflictLoading(false);
    }
  };

  const handleRunRecurrence = async () => {
    setSimError(null);
    setSimRecLoading(true);
    try {
      const res = await xrayApi.simularRecorrenciaRollback();
      setSimRecResult(res);
      showToast({
        variant: "success",
        title: `Rollback atômico comprovado (${res.pgCode})`,
        description: `Conflito na semana ${res.semanaConflitante}/${res.semanasSolicitadas} → ${res.reservasPersistidas} reservas persistidas.`,
      });
    } catch (err) {
      setSimError(err);
    } finally {
      setSimRecLoading(false);
    }
  };

  const handleRunImmutability = async () => {
    setSimError(null);
    setSimLogLoading(true);
    try {
      const res = await xrayApi.simularImutabilidadeLog();
      setSimLogResult(res);
      showToast({
        variant: "success",
        title: `Imutabilidade comprovada: SQLSTATE ${res.pgCode}`,
        description: `Trigger ${res.trigger} bloqueou o DELETE em log_reservas.`,
      });
    } catch (err) {
      setSimError(err);
    } finally {
      setSimLogLoading(false);
    }
  };

  const handleCopySql = async (item: XrayMetadataItem) => {
    try {
      await navigator.clipboard.writeText(item.sql);
      setCopiedKey(`${item.categoria}:${item.nome}`);
      showToast({ variant: "info", title: `SQL de ${item.nome} copiado!` });
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      showToast({ variant: "error", title: "Não foi possível copiar para a área de transferência." });
    }
  };

  const filteredMetadata = useMemo(() => {
    const q = sqlFilter.trim().toLowerCase();
    return metadata.filter(
      (item) =>
        item.categoria === activeCategory &&
        (q === "" ||
          item.nome.toLowerCase().includes(q) ||
          item.descricao.toLowerCase().includes(q) ||
          item.sql.toLowerCase().includes(q))
    );
  }, [metadata, activeCategory, sqlFilter]);

  return (
    <div className="space-y-6">
      {simError ? <PgErrorAlert error={simError} /> : null}

      {/* ===================================================================
          BLOCO 1: 3 SIMULADORES AO VIVO NO POSTGRESQL REAL
      =================================================================== */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white">
              <Terminal className="h-5 w-5 text-[#0891B2]" />
              Simuladores Interativos no PostgreSQL Real
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cada botão dispara comandos SQL reais em transações isoladas com <code className="font-mono">SAVEPOINT</code> + <code className="font-mono">ROLLBACK</code> (zero sujeira no banco).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
          {/* Simulador 1: EXCLUDE 23P01 */}
          <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1 font-mono-tabular text-xs font-bold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  SQLSTATE 23P01
                </span>
                <span className="font-mono text-[11px] text-slate-400">btree_gist</span>
              </div>
              <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                1. Conflito de Horário (EXCLUDE)
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Tenta executar um <code className="font-mono">INSERT</code> real sobrepondo uma reserva ativa existente para provar o bloqueio nativo via <code className="font-mono">excl_conflito_horario</code>.
              </p>

              <button
                type="button"
                disabled={simConflictLoading}
                onClick={() => void handleRunConflict()}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F3D73] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0B2545] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {simConflictLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                Executar Conflito no Postgres
              </button>
            </div>

            {simConflictResult && (
              <div className="sql-console mt-4 rounded-xl border border-slate-800 p-3.5 text-xs">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Bloqueado pelo PostgreSQL (0 alterados)
                  </span>
                  <span className="font-bold text-rose-400">{simConflictResult.pgCode}</span>
                </div>
                <pre className="overflow-x-auto whitespace-pre-wrap text-[11px] text-cyan-300">
                  {simConflictResult.sqlExecutado}
                </pre>
                <div className="mt-2.5 border-t border-slate-800 pt-2 text-[11px] text-slate-300">
                  <p>
                    <strong className="text-amber-300">constraint:</strong>{" "}
                    {simConflictResult.constraint}
                  </p>
                  <p className="mt-1 text-rose-300">
                    {simConflictResult.mensagemPostgres}
                  </p>
                  {simConflictResult.detail && (
                    <p className="mt-1 break-words text-slate-400">
                      {simConflictResult.detail}
                    </p>
                  )}
                </div>
              </div>
            )}
          </article>

          {/* Simulador 2: Rollback Atômico de Recorrência */}
          <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-50 px-2.5 py-1 font-mono-tabular text-xs font-bold text-cyan-800 ring-1 ring-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:ring-cyan-800">
                  <Repeat className="h-3.5 w-3.5" />
                  ATOMICIDADE
                </span>
                <span className="font-mono text-[11px] text-slate-400">PL/pgSQL</span>
              </div>
              <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                2. Rollback Atômico de Recorrência
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Planta um conflito na <strong>semana 3 de 4</strong> e invoca <code className="font-mono">fn_criar_reserva_recorrente</code> para provar que as semanas 1 e 2 são revertidas integralmente.
              </p>

              <button
                type="button"
                disabled={simRecLoading}
                onClick={() => void handleRunRecurrence()}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0891B2] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-cyan-700 disabled:opacity-60"
              >
                {simRecLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                Executar Rollback no Postgres
              </button>
            </div>

            {simRecResult && (
              <div className="sql-console mt-4 rounded-xl border border-slate-800 p-3.5 text-xs">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {simRecResult.reservasPersistidas} reservas salvas (tudo-ou-nada)
                  </span>
                  <span className="font-bold text-rose-400">{simRecResult.pgCode}</span>
                </div>
                <pre className="overflow-x-auto whitespace-pre-wrap text-[11px] text-cyan-300">
                  {simRecResult.sqlExecutado}
                </pre>
                <div className="mt-2.5 border-t border-slate-800 pt-2 text-[11px] text-slate-300">
                  <p>
                    <strong className="text-amber-300">conflito:</strong> Semana{" "}
                    {simRecResult.semanaConflitante} de {simRecResult.semanasSolicitadas}
                  </p>
                  <p className="mt-1 text-rose-300">
                    {simRecResult.mensagemPostgres}
                  </p>
                </div>
              </div>
            )}
          </article>

          {/* Simulador 3: Imutabilidade Append-Only P0001 */}
          <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 font-mono-tabular text-xs font-bold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800">
                  <Lock className="h-3.5 w-3.5" />
                  SQLSTATE P0001
                </span>
                <span className="font-mono text-[11px] text-slate-400">append-only</span>
              </div>
              <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                3. Imutabilidade de log_reservas
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Executa um <code className="font-mono">DELETE</code> real no registro mais recente de auditoria para demonstrar o bloqueio do trigger <code className="font-mono">trg_bloquear_alteracao_log_reservas</code>.
              </p>

              <button
                type="button"
                disabled={simLogLoading}
                onClick={() => void handleRunImmutability()}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-700 dark:hover:bg-slate-600"
              >
                {simLogLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                Testar DELETE em log_reservas
              </button>
            </div>

            {simLogResult && (
              <div className="sql-console mt-4 rounded-xl border border-slate-800 p-3.5 text-xs">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Bloqueado pelo Trigger (0 apagados)
                  </span>
                  <span className="font-bold text-amber-400">{simLogResult.pgCode}</span>
                </div>
                <pre className="overflow-x-auto whitespace-pre-wrap text-[11px] text-cyan-300">
                  {simLogResult.sqlExecutado}
                </pre>
                <div className="mt-2.5 border-t border-slate-800 pt-2 text-[11px] text-slate-300">
                  <p>
                    <strong className="text-amber-300">trigger:</strong>{" "}
                    {simLogResult.trigger}
                  </p>
                  <p className="mt-1 text-amber-200">
                    {simLogResult.mensagemPostgres}
                  </p>
                </div>
              </div>
            )}
          </article>
        </div>
      </section>

      {/* ===================================================================
          BLOCO 2: CATÁLOGO SQL REAL (pg_constraint, pg_trigger, pg_proc, pg_views)
      =================================================================== */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <Code2 className="h-5 w-5 text-[#0F3D73] dark:text-cyan-400" />
              Catálogo SQL Real do PostgreSQL
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Definições extraídas ao vivo de <code className="font-mono">pg_constraint</code>, <code className="font-mono">pg_trigger</code>, <code className="font-mono">pg_proc</code> e <code className="font-mono">pg_views</code>.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <label htmlFor="xray-search" className="sr-only">
              Filtrar objetos SQL
            </label>
            <input
              id="xray-search"
              type="search"
              value={sqlFilter}
              onChange={(e) => setSqlFilter(e.target.value)}
              placeholder="Filtrar por nome ou SQL..."
              className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        {/* Abas de Categoria */}
        <div
          role="tablist"
          aria-label="Categorias de objetos SQL"
          className="mt-4 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3 dark:border-slate-800"
        >
          {CATEGORY_TABS.map((tab) => {
            const count = metadata.filter((i) => i.categoria === tab.key).length;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeCategory === tab.key}
                onClick={() => setActiveCategory(tab.key)}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeCategory === tab.key
                    ? "bg-[#0F3D73] text-white dark:bg-blue-600"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label}
                <span className="rounded-full bg-black/15 px-1.5 py-0.2 font-mono-tabular text-[11px]">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {metaLoading ? (
          <div className="mt-4 space-y-3">
            <SkeletonBlock className="h-32 w-full" />
            <SkeletonBlock className="h-32 w-full" />
          </div>
        ) : filteredMetadata.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={Code2}
              title="Nenhum objeto SQL encontrado"
              description="Limpe o filtro de busca ou selecione outra categoria do catálogo PostgreSQL."
            />
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {filteredMetadata.map((item) => {
              const key = `${item.categoria}:${item.nome}`;
              const isCopied = copiedKey === key;
              return (
                <article
                  key={key}
                  className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-3 dark:bg-slate-950/60">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="font-mono text-sm font-bold text-[#0F3D73] dark:text-cyan-400">
                          {item.nome}
                        </code>
                        {item.tabela && (
                          <span className="rounded bg-slate-200/80 px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            public.{item.tabela}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        {item.descricao}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopySql(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copiar SQL
                        </>
                      )}
                    </button>
                  </div>

                  <pre className="sql-console max-h-72 overflow-auto p-4 text-xs leading-relaxed">
                    <code>{item.sql}</code>
                  </pre>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ===================================================================
          BLOCO 3: FEED AO VIVO DE log_reservas (TOP 15)
      =================================================================== */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
              <Database className="h-4 w-4 text-[#0891B2]" />
              Últimos 15 Eventos em <code className="font-mono">log_reservas</code>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Monitor em tempo real das gravações automáticas disparadas pelo trigger <code className="font-mono">trg_auditar_reserva</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Auto-atualizar (10s)
            </label>

            <button
              type="button"
              disabled={feedLoading}
              onClick={() => void loadFeed(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${feedLoading ? "animate-spin" : ""}`} />
              Atualizar
            </button>
          </div>
        </div>

        {feedError ? <PgErrorAlert error={feedError} className="mt-4" /> : null}

        {feedLoading && feedLogs.length === 0 ? (
          <div className="mt-4 space-y-2">
            <SkeletonBlock className="h-10 w-full" />
            <SkeletonBlock className="h-10 w-full" />
            <SkeletonBlock className="h-10 w-full" />
          </div>
        ) : feedLogs.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={Database}
              title="Nenhum evento recente em log_reservas"
              description="Crie, aprove, reagende ou cancele uma reserva para visualizar os eventos disparados pelo trigger."
            />
          </div>
        ) : (
        <div className="mt-4 space-y-2">
          {feedLogs.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  #{ev.id}
                </span>
                <AcaoLogBadge acao={ev.acao} />
                <span className="font-semibold text-slate-900 dark:text-white">
                  Reserva #{ev.reserva_id} (Lab {ev.laboratorio_nome ?? "—"})
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {ev.status_anterior ? `${ev.status_anterior} → ` : ""}
                  {ev.status_novo}
                </span>
                {ev.motivo && (
                  <span className="text-slate-500 italic dark:text-slate-400">
                    “{ev.motivo}”
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
                <span>{ev.alterado_por_nome ?? "Sistema"}</span>
                <time className="font-mono-tabular text-[11px]">
                  {formatDateTimeBr(ev.alterado_em)}
                </time>
              </div>
            </div>
          ))}
        </div>
        )}
      </section>
    </div>
  );
}
