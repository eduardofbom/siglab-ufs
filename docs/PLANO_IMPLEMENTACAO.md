# Plano de Implementação — SIGLab-UFS (Fechado v2.1)

**Disciplina:** Engenharia de Dados — Sistemas de Informação (UFS)  
**Arquitetura Fechada:** Monorepo (`database/`, `backend/`, `frontend/`, `docs/`)  
**Banco de Dados:** PostgreSQL 15+ & Auth no **Supabase** (projeto `siglab-ufs`, região `sa-east-1` São Paulo)  
**Backend:** Node.js + TypeScript + **Express** + driver `pg` + `@supabase/supabase-js` (Deploy Vercel — Root Directory `backend`)  
**Frontend:** **React + Vite + TypeScript + Tailwind CSS** (Deploy Vercel — Root Directory `frontend`)  
**Contrato de Integração:** [CONTRATO_API.md](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/CONTRATO_API.md) + [openapi.yaml](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/openapi.yaml) + modo mock (`VITE_USE_MOCKS=true`)

---

## 1. Decisões Arquiteturais Fechadas (Sessões 1 e 2)

| Item | Decisão Final |
| :--- | :--- |
| **Repositório** | Monorepo (`eduardofbom/siglab-ufs`) com 2 projetos separados na Vercel (`backend` e `frontend`). |
| **Backend** | Express + TypeScript rodando como Vercel Serverless Function; acesso SQL explícito com `pg` + validação Auth com `@supabase/supabase-js`. |
| **Frontend** | React + Vite + TypeScript + Tailwind CSS; cliente HTTP tipado com suporte a `VITE_USE_MOCKS=true` para desenvolvimento paralelo ao backend. |
| **CORS** | Controlado por `CORS_ORIGIN` aceitando `http://localhost:5173`, URL de produção da Vercel e previews `*.vercel.app`. |
| **Janela Temporal** | Segunda a sábado (`ISODOW BETWEEN 1 AND 6`), `07:00` às `22:15` em `America/Maceio` (UTC-3), duração de `45 min` a `3h`, incrementos de 15 min na UI. |
| **Recorrência** | De **2 a 16 semanas** consecutivas (semestre completo), inserção atômica via `fn_criar_reserva_recorrente` (rollback total em conflito `23P01`), cancelamento individual ou da série futura (`cancelar_serie`). |
| **Alteração/Cancelamento** | Apenas **reservas futuras** (bloqueio via trigger no banco); cancelamento exige **motivo obrigatório** (`CHECK` de >= 3 caracteres). |
| **Contas Demo (Login Híbrido)** | `tecnico@siglab.ufs.br`, `professor@siglab.ufs.br` e `monitor@siglab.ufs.br` (criadas no Supabase Auth + tabela `usuarios`). |
| **Git Workflow** | Branches organizadas por parte (`feat/parte-1-...` até `feat/parte-5-...`) integradas via PR na `main`. |

---

## 2. Divisão em 5 Partes Equilibradas

| Parte | Camada | Responsável | Branch | Escopo |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Database (Supabase)** | **Eduardo** | `feat/parte-1-database-supabase` | Todo o banco PostgreSQL no Supabase (7 migrations, triggers, recorrência 2–16 sem, RLS, 4 views, seed realista, 3 contas Auth), verificação SQL, DER + Dicionário de Dados, `CONTRATO_API.md`, `openapi.yaml` e esqueletos iniciais de `/backend` e `/frontend`. |
| **2** | **Backend (Core + CRUDs)** | Colega 1 | `feat/parte-2-backend-core-cruds` | Pool `pg` + Supabase Auth, CORS, middleware JWT/RBAC, tradutor global de `SQLSTATE`, `/api/health`, `/api/auth/*`, `/api/laboratorios/*`, `/api/usuarios/*` e deploy backend na Vercel. |
| **3** | **Backend (Reservas + Analytics + Raio-X)** | Colega 2 | `feat/parte-3-backend-reservas-analytics` | `/api/reservas/*` (pontual, recorrente, disponibilidade `&&`, aprovar, reagendar, cancelar), `/api/auditoria/*`, `/api/analytics/resumo` (4 views) e `/api/postgres-xray/*` (metadata SQL + simuladores reais `23P01` e `append-only`). |
| **4** | **Frontend (Core + CRUDs + Agenda/Reservas)** | Colega 3 | `feat/parte-4-frontend-core-agenda` | AuthContext híbrido, Login com 3 botões demo, layout/navegação, telas de Laboratórios e Usuários, Agenda Visual (`07:00–22:15`, passos de 15 min) + busca de disponibilidade e Gestão de Reservas (pontual/recorrente 2–16 sem, aprovação, reagendamento, cancelamento com motivo). |
| **5** | **Frontend (Auditoria + Dashboard + Raio-X + Deploy)** | Colega 4 | `feat/parte-5-frontend-analytics-raiox` | Tela de Auditoria Global + timeline por reserva, Dashboard Analítico (KPIs, ocupação %, heatmap de horários de pico, ranking), aba "Raio-X do PostgreSQL" (SQL + simuladores + feed de logs), integração final e deploy frontend na Vercel + `README.md`. |

---

## 3. Escopo da Entrega Inicial (Esta Rodada)

Conforme definido na Sessão 2 (`11C`, `12A`, `13A`, `14A`):
1. **Parte 1 completa e em produção no Supabase** (projeto `siglab-ufs`, região São Paulo): 7 migrations aplicadas, 3 contas demo Auth criadas, `seed.sql` populado e script de verificação validando todos os bloqueios nativos do Postgres.
2. **Esqueletos iniciais prontos em `/backend` e `/frontend`** (sem implementar as regras das Partes 2–5, mas compilando limpos com `npm run build`, já configurados com TypeScript, Express/Vercel, React/Vite/Tailwind, tipos compartilhados do contrato e modo mock inicial no `/frontend`).
3. **5 Issues detalhadas abertas no GitHub (`eduardofbom/siglab-ufs`)** contendo instruções gerais do projeto, instruções por camada (`database`, `backend`, `frontend`) e instruções específicas de cada parte.
