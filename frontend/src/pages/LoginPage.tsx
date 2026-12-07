import {
  Database,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  LogIn,
  Moon,
  Shield,
  Sun,
  UserCheck,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { PgErrorAlert } from "../components/ui/PgErrorAlert";
import {
  DEMO_ACCOUNTS_META,
  getHomeRouteForPerfil,
  useAuth,
} from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useToast } from "../contexts/ToastContext";
import type { PerfilUsuario } from "../types/api";

const DEMO_CARD_CONFIG: Array<{
  perfil: PerfilUsuario;
  icon: typeof Shield;
  accent: string;
}> = [
  {
    perfil: "tecnico",
    icon: Shield,
    accent:
      "text-blue-700 bg-blue-50 ring-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-800",
  },
  {
    perfil: "professor",
    icon: GraduationCap,
    accent:
      "text-cyan-700 bg-cyan-50 ring-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:ring-cyan-800",
  },
  {
    perfil: "monitor",
    icon: UserCheck,
    accent:
      "text-indigo-700 bg-indigo-50 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800",
  },
];

export function LoginPage() {
  const { usuario, isAuthenticated, login, demoLogin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState<PerfilUsuario | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (isAuthenticated && usuario) {
      navigate(getHomeRouteForPerfil(usuario.perfil), { replace: true });
    }
  }, [isAuthenticated, usuario, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedUser = await login(email.trim(), password);
      showToast({
        variant: "success",
        title: `Bem-vindo(a), ${loggedUser.nome}`,
        description: `Autenticado como ${loggedUser.perfil}.`,
      });
      navigate(getHomeRouteForPerfil(loggedUser.perfil), { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (perfil: PerfilUsuario) => {
    setError(null);
    setDemoLoading(perfil);
    try {
      const loggedUser = await demoLogin(perfil);
      showToast({
        variant: "success",
        title: `Sessão demo iniciada (${DEMO_ACCOUNTS_META[perfil].label})`,
        description: `Conectado ao Supabase Auth como ${loggedUser.email}`,
      });
      navigate(getHomeRouteForPerfil(loggedUser.perfil), { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setDemoLoading(null);
    }
  };

  const isBusy = submitting || demoLoading !== null;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-sky-50/40 to-blue-100/50 px-4 py-10 dark:from-slate-950 dark:via-[#091529] dark:to-slate-950">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === "dark" ? "Mudar para modo claro" : "Mudar para modo escuro"}
        className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white/90 text-slate-600 shadow-xs backdrop-blur-xs transition hover:bg-white dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300"
      >
        {theme === "dark" ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4" />
        )}
      </button>

      <div className="w-full max-w-md">
        {/* Cabeçalho da Marca */}
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B2545] via-[#0F3D73] to-[#0891B2] font-display text-xl font-extrabold text-white shadow-lg shadow-blue-900/20">
            SL
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            SIGLab-UFS
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Sistema Integrado de Gestão de Laboratórios da UFS
          </p>
        </div>

        {/* Card Central Minimalista */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
          {error ? <PgErrorAlert error={error} className="mb-5" /> : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                E-mail institucional
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                required
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tecnico@siglab.ufs.br"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-cyan-500"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Senha
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-11 text-sm text-slate-900 transition placeholder:text-slate-400 focus:border-[#0F3D73] focus:outline-none focus:ring-2 focus:ring-[#0F3D73]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-cyan-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F3D73] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B2545] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              {submitting ? "Autenticando..." : "Entrar com e-mail e senha"}
            </button>
          </form>

          {/* Separador */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Acesso rápido • 1 clique (Demo)
            </span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          {/* 3 Cards Demo clicáveis */}
          <div className="space-y-2.5">
            {DEMO_CARD_CONFIG.map(({ perfil, icon: Icon, accent }) => {
              const meta = DEMO_ACCOUNTS_META[perfil];
              const isCardLoading = demoLoading === perfil;
              return (
                <button
                  key={perfil}
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleDemoLogin(perfil)}
                  className="group flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-[#0F3D73]/40 hover:bg-white hover:shadow-xs disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-cyan-700 dark:hover:bg-slate-800/80"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ${accent}`}
                  >
                    {isCardLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        Entrar como {meta.label}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-slate-400 group-hover:text-[#0F3D73] dark:group-hover:text-cyan-400">
                        {isCardLoading ? "Entrando..." : "→"}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {meta.resumo}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-5 flex flex-wrap items-center justify-center gap-1.5 text-center text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
          <Database className="h-3.5 w-3.5 shrink-0 text-[#0891B2]" />
          <span>PostgreSQL 15+ (Supabase) • btree_gist • Append-Only • Views SQL</span>
        </p>
      </div>
    </div>
  );
}
