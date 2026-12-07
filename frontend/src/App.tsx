import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
import { AuthProvider, getHomeRouteForPerfil, useAuth } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ToastProvider } from "./contexts/ToastContext";
import { AgendaPage } from "./pages/AgendaPage";
import { AuditoriaPage } from "./pages/AuditoriaPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LaboratoriosPage } from "./pages/LaboratoriosPage";
import { LoginPage } from "./pages/LoginPage";
import { RaioXPostgresPage } from "./pages/RaioXPostgresPage";
import { ReservasPage } from "./pages/ReservasPage";
import { UsuariosPage } from "./pages/UsuariosPage";

function HomeRedirect() {
  const { usuario, isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated || !usuario) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getHomeRouteForPerfil(usuario.perfil)} replace />;
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/" element={<HomeRedirect />} />

              <Route
                element={
                  <ProtectedRoute>
                    <AppShell />
                  </ProtectedRoute>
                }
              >
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/agenda" element={<AgendaPage />} />
                <Route path="/reservas" element={<ReservasPage />} />
                <Route path="/laboratorios" element={<LaboratoriosPage />} />

                <Route
                  path="/usuarios"
                  element={
                    <ProtectedRoute allowedRoles={["tecnico"]}>
                      <UsuariosPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/auditoria"
                  element={
                    <ProtectedRoute allowedRoles={["tecnico", "professor"]}>
                      <AuditoriaPage />
                    </ProtectedRoute>
                  }
                />

                <Route path="/raio-x-postgres" element={<RaioXPostgresPage />} />
              </Route>

              <Route path="*" element={<HomeRedirect />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
