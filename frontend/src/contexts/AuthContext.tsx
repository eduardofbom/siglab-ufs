import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  authApi,
  clearStoredSession,
  getStoredToken,
  getStoredUsuario,
  persistSession,
  registerSessionRefreshedHandler,
  registerUnauthorizedHandler,
  reservasApi,
} from "../services/api";
import type { PerfilUsuario, Usuario } from "../types/api";

export const DEMO_ACCOUNTS_META: Record<
  PerfilUsuario,
  { email: string; label: string; resumo: string }
> = {
  tecnico: {
    email: "tecnico@siglab.ufs.br",
    label: "Técnico (Admin)",
    resumo: "Gerencia labs, usuários, aprova e cancela reservas",
  },
  professor: {
    email: "professor@siglab.ufs.br",
    label: "Professor",
    resumo: "Reservas auto-confirmadas e aprova pendências",
  },
  monitor: {
    email: "monitor@siglab.ufs.br",
    label: "Monitor",
    resumo: "Reservas entram como pendentes de aprovação",
  },
};

export const DEMO_DEFAULT_PASSWORD =
  import.meta.env.VITE_DEMO_PASSWORD || "Siglab@2026";

export function getHomeRouteForPerfil(perfil: PerfilUsuario): string {
  return perfil === "tecnico" ? "/dashboard" : "/agenda";
}

interface AuthContextValue {
  usuario: Usuario | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  pendingCount: number;
  login: (email: string, password: string) => Promise<Usuario>;
  demoLogin: (perfil: PerfilUsuario) => Promise<Usuario>;
  logout: () => Promise<void>;
  refreshPendingCount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(() => getStoredUsuario());
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));
  const [pendingCount, setPendingCount] = useState<number>(0);

  const usuarioRef = useRef<Usuario | null>(usuario);
  usuarioRef.current = usuario;

  const fetchPendingForUser = useCallback(async (targetUser: Usuario | null) => {
    if (
      !targetUser ||
      (targetUser.perfil !== "tecnico" && targetUser.perfil !== "professor")
    ) {
      setPendingCount(0);
      return;
    }

    try {
      const res = await reservasApi.list({
        status: "pendente",
        page: 1,
        pageSize: 1,
      });
      setPendingCount(res.pagination.totalItems);
    } catch {
      // mantém contador atual em erro transitório
    }
  }, []);

  const refreshPendingCount = useCallback(async () => {
    await fetchPendingForUser(usuarioRef.current);
  }, [fetchPendingForUser]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUsuario(null);
      setPendingCount(0);
    });
    registerSessionRefreshedHandler((refreshedUser) => {
      setUsuario(refreshedUser);
    });
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    authApi
      .me()
      .then((me) => {
        if (cancelled) return;
        setUsuario(me);
        localStorage.setItem("siglab_usuario", JSON.stringify(me));
        void fetchPendingForUser(me);
      })
      .catch(() => {
        if (cancelled) return;
        clearStoredSession();
        setUsuario(null);
        setPendingCount(0);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fetchPendingForUser]);

  const login = useCallback(
    async (email: string, password: string): Promise<Usuario> => {
      const session = await authApi.login(email, password);
      persistSession(session);
      setUsuario(session.usuario);
      void fetchPendingForUser(session.usuario);
      return session.usuario;
    },
    [fetchPendingForUser]
  );

  const demoLogin = useCallback(
    async (perfil: PerfilUsuario): Promise<Usuario> => {
      const account = DEMO_ACCOUNTS_META[perfil];
      return login(account.email, DEMO_DEFAULT_PASSWORD);
    },
    [login]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // descarta sessão mesmo se servidor não responder
    }
    clearStoredSession();
    setUsuario(null);
    setPendingCount(0);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      usuario,
      isAuthenticated: Boolean(usuario),
      isLoading,
      pendingCount,
      login,
      demoLogin,
      logout,
      refreshPendingCount,
    }),
    [usuario, isLoading, pendingCount, login, demoLogin, logout, refreshPendingCount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider.");
  }
  return ctx;
}
