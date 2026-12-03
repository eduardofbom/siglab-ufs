# Frontend Web — SIGLab-UFS (`frontend/`)

**Stack:** React 19 · Vite · TypeScript · Tailwind CSS v4 · React Router · Recharts · Lucide Icons  
**Deploy:** Projeto separado na Vercel com **Root Directory = `frontend`**  
**Contrato Obrigatório:** [CONTRATO_API.md](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/CONTRATO_API.md) e [openapi.yaml](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/openapi.yaml)

---

## Como rodar localmente (inclusive sem o Backend pronto!)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Aplicação local: `http://localhost:5173`

### Desenvolvimento Paralelo (`VITE_USE_MOCKS`)
- Mantenha `VITE_USE_MOCKS=true` no `.env` enquanto as **Partes 2 e 3 (Backend)** estão em andamento. O cliente `src/services/api.ts` devolve mocks fiéis ao contrato.
- Assim que a API estiver no ar, altere para `VITE_USE_MOCKS=false` e informe `VITE_API_URL`.

## Divisão entre Partes 4 e 5

- **Parte 4 (Auth Híbrida, Layout, CRUDs & Agenda/Reservas):**
  - `src/contexts/AuthContext.tsx`, `src/components/layout/**`
  - `src/pages/LoginPage.tsx`, `LaboratoriosPage.tsx`, `UsuariosPage.tsx`, `AgendaPage.tsx`, `ReservasPage.tsx`
  - `src/components/laboratorios/**`, `usuarios/**`, `agenda/**`
- **Parte 5 (Auditoria, Dashboard, Raio-X do PostgreSQL & Deploy Vercel):**
  - `src/pages/AuditoriaPage.tsx`, `DashboardPage.tsx`, `RaioXPostgresPage.tsx`
  - `src/components/auditoria/**`, `dashboard/**`, `raiox/**`
  - Integração final (`VITE_USE_MOCKS=false`) + deploy Vercel + `README.md` raiz.
