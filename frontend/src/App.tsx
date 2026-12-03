import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { API_BASE_URL, USE_MOCKS } from "./services/api";

function PlaceholderPage({ title, owner }: { title: string; owner: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
        {owner}
      </span>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">
        Esqueleto inicial pronto. Consulte <code>docs/CONTRATO_API.md</code> e{" "}
        <code>docs/ISSUES_DIVISAO_GRUPO.md</code> para implementar esta tela.
      </p>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
            <div>
              <strong className="text-lg font-bold text-slate-900">SIGLab-UFS</strong>
              <span className="ml-3 rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {USE_MOCKS ? "Modo Mock (Paralelo)" : `API: ${API_BASE_URL}`}
              </span>
            </div>
            <nav className="flex flex-wrap gap-3 text-sm font-medium text-slate-700">
              <Link className="hover:text-blue-600" to="/login">Login</Link>
              <Link className="hover:text-blue-600" to="/agenda">Agenda</Link>
              <Link className="hover:text-blue-600" to="/reservas">Reservas</Link>
              <Link className="hover:text-blue-600" to="/laboratorios">Laboratórios</Link>
              <Link className="hover:text-blue-600" to="/usuarios">Usuários</Link>
              <Link className="hover:text-blue-600" to="/auditoria">Auditoria</Link>
              <Link className="hover:text-blue-600" to="/dashboard">Dashboard</Link>
              <Link className="hover:text-blue-600" to="/raio-x-postgres">Raio-X Postgres</Link>
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-6xl p-6">
          <Routes>
            <Route path="/" element={<Navigate to="/agenda" replace />} />
            <Route path="/login" element={<PlaceholderPage title="Login Híbrido (3 Perfis Demo)" owner="Parte 4 — Frontend" />} />
            <Route path="/agenda" element={<PlaceholderPage title="Agenda Visual & Disponibilidade" owner="Parte 4 — Frontend" />} />
            <Route path="/reservas" element={<PlaceholderPage title="Gestão de Reservas (Pontual/Recorrente)" owner="Parte 4 — Frontend" />} />
            <Route path="/laboratorios" element={<PlaceholderPage title="CRUD de Laboratórios" owner="Parte 4 — Frontend" />} />
            <Route path="/usuarios" element={<PlaceholderPage title="CRUD de Usuários" owner="Parte 4 — Frontend" />} />
            <Route path="/auditoria" element={<PlaceholderPage title="Auditoria Global (log_reservas)" owner="Parte 5 — Frontend" />} />
            <Route path="/dashboard" element={<PlaceholderPage title="Dashboard Analítico (Views SQL)" owner="Parte 5 — Frontend" />} />
            <Route path="/raio-x-postgres" element={<PlaceholderPage title="Raio-X do PostgreSQL" owner="Parte 5 — Frontend" />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
