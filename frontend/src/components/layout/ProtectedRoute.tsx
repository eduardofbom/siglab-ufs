import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { getHomeRouteForPerfil, useAuth } from "../../contexts/AuthContext";
import type { PerfilUsuario } from "../../types/api";

interface ProtectedRouteProps {
  allowedRoles?: PerfilUsuario[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { usuario, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-3 border-slate-200 border-t-[#0F3D73] dark:border-slate-800 dark:border-t-cyan-400" />
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Verificando sessão SIGLab-UFS...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !usuario) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(usuario.perfil)) {
    return <Navigate to={getHomeRouteForPerfil(usuario.perfil)} replace />;
  }

  return <>{children}</>;
}
