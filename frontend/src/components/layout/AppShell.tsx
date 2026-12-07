import {
  BarChart3,
  Building2,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Database,
  History,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Sun,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  DEMO_ACCOUNTS_META,
  getHomeRouteForPerfil,
  useAuth,
} from "../../contexts/AuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import { useToast } from "../../contexts/ToastContext";
import type { PerfilUsuario } from "../../types/api";
import { PerfilBadge } from "../ui/StatusBadge";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  roles: PerfilUsuario[];
  section: "operacao" | "cadastros" | "inteligencia";
  showPendingBadge?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: BarChart3,
    roles: ["tecnico", "professor", "monitor"],
    section: "inteligencia",
  },
  {
    to: "/agenda",
    label: "Agenda Visual",
    icon: CalendarDays,
    roles: ["tecnico", "professor", "monitor"],
    section: "operacao",
  },
  {
    to: "/reservas",
    label: "Reservas",
    icon: ClipboardList,
    roles: ["tecnico", "professor", "monitor"],
    section: "operacao",
    showPendingBadge: true,
  },
  {
    to: "/laboratorios",
    label: "Laboratórios",
    icon: Building2,
    roles: ["tecnico", "professor", "monitor"],
    section: "cadastros",
  },
  {
    to: "/usuarios",
    label: "Usuários",
    icon: Users,
    roles: ["tecnico"],
    section: "cadastros",
  },
  {
    to: "/auditoria",
    label: "Auditoria",
    icon: History,
    roles: ["tecnico", "professor"],
    section: "inteligencia",
  },
  {
    to: "/raio-x-postgres",
    label: "Raio-X Postgres",
    icon: Database,
    roles: ["tecnico", "professor", "monitor"],
    section: "inteligencia",
  },
];

const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": {
    title: "Dashboard Analítico",
    subtitle: "Indicadores alimentados diretamente pelas Views SQL do PostgreSQL",
  },
  "/agenda": {
    title: "Agenda Visual",
    subtitle: "Grade de segunda a sábado (07:00–22:15 • America/Maceio)",
  },
  "/reservas": {
    title: "Gestão de Reservas",
    subtitle: "Solicitações pontuais, séries recorrentes e fila de aprovação",
  },
  "/laboratorios": {
    title: "Laboratórios Acadêmicos",
    subtitle: "D1, D2, D3, Hardware e cadastro operacional da UFS",
  },
  "/usuarios": {
    title: "Usuários e Perfis",
    subtitle: "Gestão sincronizada com Supabase Auth (técnicos, professores e monitores)",
  },
  "/auditoria": {
    title: "Auditoria Global",
    subtitle: "Trilha imutável (append-only) registrada automaticamente em log_reservas",
  },
  "/raio-x-postgres": {
    title: "Raio-X do PostgreSQL",
    subtitle: "Simuladores ao vivo, catálogo SQL real e monitor de eventos",
  },
};

const SECTION_ORDER: Array<{
  key: NavItem["section"];
  label: string;
}> = [
  { key: "operacao", label: "Operação" },
  { key: "cadastros", label: "Cadastros" },
  { key: "inteligencia", label: "Analytics & PostgreSQL" },
];

export function AppShell() {
  const { usuario, pendingCount, demoLogin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [switchingPerfil, setSwitchingPerfil] = useState<PerfilUsuario | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setUserMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (!usuario) return null;

  const visibleNavItems = NAV_ITEMS.filter((item) =>
    item.roles.includes(usuario.perfil)
  );
  const routeInfo = ROUTE_TITLES[location.pathname] ?? {
    title: "SIGLab-UFS",
    subtitle: "Sistema Integrado de Gestão de Laboratórios",
  };

  const handleQuickSwitch = async (perfil: PerfilUsuario) => {
    const targetEmail = DEMO_ACCOUNTS_META[perfil].email;
    if (usuario.email === targetEmail || switchingPerfil) return;
    setSwitchingPerfil(perfil);
    try {
      const nextUser = await demoLogin(perfil);
      setUserMenuOpen(false);
      showToast({
        variant: "success",
        title: `Perfil alterado para ${DEMO_ACCOUNTS_META[perfil].label}`,
        description: `Sessão autenticada como ${nextUser.nome}`,
      });
      navigate(getHomeRouteForPerfil(nextUser.perfil), { replace: true });
    } catch (err) {
      showToast({
        variant: "error",
        title: "Falha ao trocar conta demo",
        description:
          err instanceof Error
            ? err.message
            : "Não foi possível autenticar a conta selecionada.",
      });
    } finally {
      setSwitchingPerfil(null);
    }
  };

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#0B2545] text-slate-100">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#1D4ED8] to-[#0891B2] font-display text-sm font-extrabold text-white shadow-md">
            SL
          </div>
          <div className="leading-tight">
            <span className="block font-display text-base font-extrabold tracking-tight text-white">
              SIGLab-UFS
            </span>
            <span className="block text-[11px] font-medium text-cyan-200/80">
              Laboratórios • Eng. Dados
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Fechar menu"
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Navegação principal" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {SECTION_ORDER.map((section) => {
          const items = visibleNavItems.filter((item) => item.section === section.key);
          if (items.length === 0) return null;
          return (
            <div key={section.key}>
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                {section.label}
              </p>
              <ul className="space-y-1">
                {items.map((item) => {
                  const Icon = item.icon;
                  const showBadge =
                    item.showPendingBadge &&
                    (usuario.perfil === "tecnico" || usuario.perfil === "professor") &&
                    pendingCount > 0;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className={({ isActive }) =>
                          `group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                            isActive
                              ? "bg-white/14 text-white shadow-sm ring-1 ring-white/15"
                              : "text-slate-300 hover:bg-white/8 hover:text-white"
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span className="flex items-center gap-3">
                              <Icon
                                className={`h-4 w-4 ${
                                  isActive
                                    ? "text-cyan-300"
                                    : "text-slate-400 group-hover:text-cyan-200"
                                }`}
                              />
                              <span>{item.label}</span>
                            </span>
                            {showBadge && (
                              <span
                                title={`${pendingCount} reserva(s) pendente(s)`}
                                className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold text-slate-950"
                              >
                                {pendingCount}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 px-4 py-3.5 text-xs text-slate-300/85">
        <div className="flex items-center justify-between">
          <span className="font-mono-tabular text-[11px] text-cyan-300">
            PostgreSQL 15+ • UFS
          </span>
          <span className="h-2 w-2 rounded-full bg-emerald-400" title="Supabase conectado" />
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          Janela oficial: Seg–Sáb · 07:00–22:15
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Sidebar Desktop Fixa (256px) */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/20 lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Sidebar Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação"
          className="fixed inset-0 z-40 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 max-w-[85vw] shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 py-3.5 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de navegação"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
                {routeInfo.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block dark:text-slate-400">
                {routeInfo.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Toggle Light / Dark */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? "Mudar para modo claro" : "Mudar para modo escuro"
              }
              title={theme === "dark" ? "Modo claro" : "Modo escuro"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {/* Menu do Usuário + Troca Rápida Demo */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700/80"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0F3D73] text-xs font-bold text-white dark:bg-cyan-600">
                  {usuario.nome.slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden max-w-40 leading-tight sm:block">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {usuario.nome}
                  </p>
                  <p className="truncate font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                    {usuario.perfil}
                  </p>
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {usuario.nome}
                      </p>
                      <PerfilBadge perfil={usuario.perfil} />
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                      {usuario.email}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-slate-400">
                      Matrícula: {usuario.matricula}
                    </p>
                  </div>

                  {/* Atalho discreto para trocar conta demo em 1 clique */}
                  <div className="border-b border-slate-100 py-2 dark:border-slate-800">
                    <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                      Trocar conta demo (1 clique)
                    </p>
                    {(["tecnico", "professor", "monitor"] as PerfilUsuario[]).map(
                      (perfil) => {
                        const meta = DEMO_ACCOUNTS_META[perfil];
                        const isCurrent = usuario.email === meta.email;
                        const isBusy = switchingPerfil === perfil;
                        return (
                          <button
                            key={perfil}
                            type="button"
                            role="menuitem"
                            disabled={isCurrent || Boolean(switchingPerfil)}
                            onClick={() => void handleQuickSwitch(perfil)}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                              isCurrent
                                ? "bg-slate-100 font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                                : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                            }`}
                          >
                            <div>
                              <span className="block font-medium">{meta.label}</span>
                              <span className="block text-[11px] text-slate-400">
                                {meta.email}
                              </span>
                            </div>
                            {isBusy ? (
                              <RefreshCw className="h-3.5 w-3.5 animate-spin text-cyan-600" />
                            ) : isCurrent ? (
                              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                ATUAL
                              </span>
                            ) : null}
                          </button>
                        );
                      }
                    )}
                  </div>

                  <div className="pt-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <LogOut className="h-4 w-4" />
                      Sair da conta
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
