# Divisão do Projeto SIGLab-UFS — 5 Issues Detalhadas (v2.1) + Mensagem para WhatsApp

Este documento traz:
1. **Mensagem pronta para enviar no grupo do WhatsApp**.
2. **As 5 Issues completas** (também criadas no GitHub `eduardofbom/siglab-ufs`), cada uma estruturada em **3 blocos obrigatórios**:
   - **Instruções Gerais do Projeto**
   - **Instruções Específicas da Camada** (`database`, `backend` ou `frontend`)
   - **Instruções Específicas da Parte** (Parte 1, 2, 3, 4 ou 5)

---

## Mensagem Pronta para o Grupo do WhatsApp

```text
Fala pessoal! Fechei a arquitetura oficial e a divisão do nosso projeto de Engenharia de Dados — *SIGLab-UFS* (Sistema Integrado de Gestão de Laboratórios da UFS: D1, D2, D3, Hardware + cadastro de novos labs).

*Como vai funcionar:*
• *Monorepo único* (`eduardofbom/siglab-ufs`) com `/database`, `/backend`, `/frontend` e `/docs`.
• *Banco PostgreSQL no Supabase* (Parte 1 — já vou subir tudo pronto e testado).
• *Backend (Express + TS + pg)* e *Frontend (React + Vite + TS + Tailwind)* *separados*, com 2 projetos independentes na Vercel apontando pro mesmo repo.
• *Contrato de API fechado* (`docs/CONTRATO_API.md` + `docs/openapi.yaml`) + *modo mock* no frontend (`VITE_USE_MOCKS=true`), então *quem ficar com Frontend (Partes 4 e 5) desenvolve ao mesmo tempo que quem ficar com Backend (Partes 2 e 3)*, sem travar ninguém!

*Divisão das 5 Partes (1 por integrante):*

1️⃣ *Parte 1 — Banco de Dados PostgreSQL no Supabase + Contrato + Esqueletos (Eduardo)*
Todo o PostgreSQL (`btree_gist`, `tstzrange` + `EXCLUDE`, janela seg–sáb 07:00–22:15, 45min–3h, triggers de auditoria append-only e auto-status por perfil, função atômica de recorrência 2–16 semanas, RLS + 3 contas demo, 4 Views analíticas, seed ~50 reservas), Dicionário de Dados, OpenAPI e esqueletos iniciais de `/backend` e `/frontend`.

2️⃣ *Parte 2 — Backend: Core, Auth/RBAC, Tradutor `SQLSTATE` & CRUDs (Laboratórios e Usuários)*
Pool `pg` + Supabase Auth, CORS, middleware JWT/RBAC, mapeamento de erros nativos do Postgres (`23P01`, `23505`, `23514`, `P0001`), `/api/health`, `/api/auth/*`, `/api/laboratorios/*`, `/api/usuarios/*` e deploy backend na Vercel.

3️⃣ *Parte 3 — Backend: Reservas (Pontual/Recorrente), Disponibilidade, Auditoria, Analytics & Raio-X*
Endpoints `/api/reservas/*` (criar, recorrência atômica 2–16 sem, disponibilidade `&&`, aprovar, reagendar, cancelar com motivo/série), `/api/auditoria/*`, `/api/analytics/resumo` (4 Views) e `/api/postgres-xray/*` (SQL real + simuladores `23P01` e log imutável).

4️⃣ *Parte 4 — Frontend: Auth Híbrida, CRUDs (Labs & Usuários), Agenda Visual & Fluxo de Reservas*
Login com 3 botões demo, layout/navegação, telas de Laboratórios e Usuários, Agenda Visual (07:00–22:15 em passos de 15 min + busca de disponibilidade) e criação/aprovação/reagendamento/cancelamento de reservas pontuais e recorrentes.

5️⃣ *Parte 5 — Frontend: Auditoria, Dashboard Analítico, Aba "Raio-X do PostgreSQL" & Deploy Web*
Tela de Auditoria + timeline por reserva, Dashboard (KPIs, ocupação %, heatmap de horários de pico, ranking), aba "Raio-X do PostgreSQL" (SQL + simuladores ao vivo + monitor de logs), integração final com a API e deploy do frontend na Vercel + README final.

As 5 issues já estão todas detalhadas (com instruções gerais, da camada e específicas de cada parte). Quem pega a *Parte 2, 3, 4 e 5*? 🚀
```

---

# As 5 Issues Detalhadas (Estrutura: Geral + Camada + Específica)

---

## Issue #1 — [Parte 1 — Database] Banco PostgreSQL Completo no Supabase, Contrato de API e Esqueletos Iniciais

**Responsável:** Eduardo  
**Labels:** `parte-1`, `database`, `postgresql`, `supabase`, `docs`  
**Branch:** `feat/parte-1-database-supabase`

### 1. Instruções Gerais do Projeto
- **Objetivo:** O **SIGLab-UFS** é um sistema CRUD + analítico focado em demonstrar domínio de **PostgreSQL** na disciplina de Engenharia de Dados (SI — UFS), gerenciando reservas dos laboratórios D1, D2, D3, Hardware e novos cadastros por professores, técnicos e monitores.
- **Monorepo:** Tudo vive em `eduardofbom/siglab-ufs` dividido em `database/`, `backend/`, `frontend/` e `docs/`.
- **Regras de negócio globais:** Fuso `America/Maceio` (UTC-3), janela **segunda a sábado das 07:00 às 22:15**, duração de **45 min a 3h**, reservas recorrentes de **2 a 16 semanas** (transação atômica), cancelamento apenas de reservas futuras com **motivo obrigatório** e 3 contas demo (`tecnico@siglab.ufs.br`, `professor@siglab.ufs.br`, `monitor@siglab.ufs.br`).
- **Contrato de integração:** Toda comunicação Backend ↔ Frontend segue rigorosamente `docs/CONTRATO_API.md` e `docs/openapi.yaml`.
- **Fluxo Git:** Trabalhe sempre na sua branch (`feat/parte-X-...`), faça commits claros e abra PR para `main` referenciando a issue (`Closes #1`).

### 2. Instruções Específicas da Camada (`database/`)
- **Ferramentas:** PostgreSQL 15+ no **Supabase** (projeto `siglab-ufs`, região `sa-east-1` São Paulo).
- **Organização:** Todas as mudanças de schema devem ser versionadas em `database/migrations/` com numeração sequencial (`001_` a `007_`), idempotentes ou claramente ordenadas, acompanhadas de `database/seed.sql` e `database/scripts/verify_postgres.sql`.
- **Segurança:** Nunca commitar senhas do banco ou `SUPABASE_SERVICE_ROLE_KEY` no repositório; usar apenas `.env.example`.
- **Padrões SQL:** Preferir `GENERATED ALWAYS AS IDENTITY`, tipos `ENUM`, constraints declarativas (`CHECK`, `EXCLUDE`), comentários SQL didáticos explicando cada recurso de PostgreSQL e `TIMESTAMPTZ` / `TSTZRANGE` padronizados em `[)`.

### 3. Instruções Específicas da Parte 1
- **Escopo sob sua responsabilidade:** `database/**`, `docs/**` e esqueletos iniciais de `backend/` e `frontend/` (apenas setup/contratos/mocks base para destravar as Partes 2–5).
- **Checklist de tarefas:**
  - [ ] Criar o projeto `siglab-ufs` no Supabase (`sa-east-1`).
  - [ ] Escrever e aplicar `001_extensions_and_types.sql` (`btree_gist` + 4 `ENUM`s).
  - [ ] Escrever e aplicar `002_core_tables.sql` (4 tabelas + `CHECK`s de janela seg–sáb 07:00–22:15, duração 45min–3h, motivo de cancelamento obrigatório + `EXCLUDE USING gist`).
  - [ ] Escrever e aplicar `003_indexes.sql` (índices B-Tree parciais e compostos).
  - [ ] Escrever e aplicar `004_audit_and_triggers.sql` (auto-status por perfil, bloqueio de lab inativo/passado, `atualizado_em`, auditoria completa e trigger **append-only** em `log_reservas`).
  - [ ] Escrever e aplicar `005_rpc_recurrence.sql` (`fn_criar_reserva_recorrente` 2–16 semanas atômica, `fn_cancelar_serie_reservas` e `fn_verificar_disponibilidade`).
  - [ ] Escrever e aplicar `006_rls_policies.sql` (RLS coerente com os 3 perfis).
  - [ ] Escrever e aplicar `007_analytical_views.sql` (`vw_agenda_reservas`, `vw_ocupacao_laboratorios`, `vw_horarios_pico`, `vw_metricas_usuarios_perfis`).
  - [ ] Criar as 3 contas demo no Supabase Auth e executar `database/seed.sql` realista (~50 reservas + histórico em `log_reservas`).
  - [ ] Executar `database/scripts/verify_postgres.sql` comprovando `23P01`, `23514`, rollback atômico e log imutável.
  - [ ] Publicar `docs/DICIONARIO_DADOS.md`, `docs/CONTRATO_API.md`, `docs/openapi.yaml` e criar esqueletos buildáveis de `/backend` e `/frontend`.
- **Critérios de aceite:** Todas as migrations + seed aplicados sem erro no Supabase; testes SQL passando 100%; `backend` e `frontend` compilando com `npm run build`.

---

## Issue #2 — [Parte 2 — Backend] Core da API, Auth/RBAC, Tradutor `SQLSTATE` e CRUDs de Laboratórios & Usuários

**Labels:** `parte-2`, `backend`, `auth`, `crud`, `vercel`  
**Branch:** `feat/parte-2-backend-core-cruds`  
**Dependências:** Issue #1 (Banco no Supabase + esqueleto `/backend`).

### 1. Instruções Gerais do Projeto
- **Objetivo:** O **SIGLab-UFS** demonstra domínio de **PostgreSQL** na disciplina de Engenharia de Dados (SI — UFS), mantendo regras críticas no banco e expondo-as via API REST limpa.
- **Monorepo:** Trabalhe exclusivamente em `backend/` (não altere `database/` nem `frontend/`).
- **Regras de negócio globais:** Fuso `America/Maceio` (UTC-3), perfis `tecnico`, `professor` e `monitor`; 3 contas demo (`tecnico@siglab.ufs.br`, `professor@siglab.ufs.br`, `monitor@siglab.ufs.br`).
- **Contrato de integração:** Todos os endpoints, status HTTP e JSONs devem seguir **exatamente** `docs/CONTRATO_API.md` e `docs/openapi.yaml`, pois o Frontend (Partes 4 e 5) desenvolve em paralelo.
- **Fluxo Git:** Crie a branch `feat/parte-2-backend-core-cruds` a partir da `main` após merge da Parte 1; abra PR com `Closes #2`.

### 2. Instruções Específicas da Camada (`backend/`)
- **Stack:** Node.js 20+, TypeScript, **Express**, driver **`pg`** (SQL explícito, sem ORM) e **`@supabase/supabase-js`** (Auth/JWT).
- **Setup local:** `cd backend && cp .env.example .env && npm install && npm run dev` (sobe em `http://localhost:3001`).
- **Variáveis de ambiente:** `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGIN`.
- **Padrão de acesso ao Postgres:** Sempre usar queries parametrizadas (`$1, $2`), definir `SET LOCAL app.current_user_id = '<id>'` dentro de transações de escrita para o trigger de auditoria identificar o autor, e nunca engolir `SQLSTATE` do PostgreSQL.
- **Deploy Vercel:** Projeto separado na Vercel apontando para o mesmo repositório com **Root Directory = `backend`** (usa `backend/api/index.ts` + `backend/vercel.json`).

### 3. Instruções Específicas da Parte 2
- **Arquivos sob sua responsabilidade:**
  - `backend/src/config/db.ts`, `backend/src/config/supabase.ts`, `backend/src/config/cors.ts`
  - `backend/src/utils/pg-errors.ts`
  - `backend/src/middlewares/auth.middleware.ts`, `backend/src/middlewares/error.middleware.ts`
  - `backend/src/routes/health.routes.ts`, `backend/src/routes/auth.routes.ts`, `backend/src/routes/laboratorios.routes.ts`, `backend/src/routes/usuarios.routes.ts`
- **Não mexer:** `reservas.routes.ts`, `auditoria.routes.ts`, `analytics.routes.ts`, `postgres-xray.routes.ts` (pertencem à Parte 3).
- **Checklist de tarefas:**
  - [ ] Configurar pool PostgreSQL (`pg`) com SSL compatível com Supabase + helper `withUserContext(userId, fn)` para `SET LOCAL app.current_user_id`.
  - [ ] Configurar CORS dinâmico lendo `CORS_ORIGIN` (aceitando `http://localhost:5173`, URL de produção e `*.vercel.app`).
  - [ ] Implementar `pg-errors.ts` + `error.middleware.ts` traduzindo `23P01`, `23505`, `23514`, `23503`, `P0001` e `42501` no JSON padrão `{ error, code, pgCode, constraint, detail }`.
  - [ ] Implementar `auth.middleware.ts` validando Bearer JWT no Supabase Auth, buscando o usuário ativo em `public.usuarios` e fornecendo guard `requireRoles(['tecnico', ...])`.
  - [ ] Implementar `GET /api/health` (testando `SELECT version()` real no Postgres).
  - [ ] Implementar `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET /api/auth/demo-accounts`.
  - [ ] Implementar CRUD de Laboratórios: `GET /api/laboratorios`, `GET /api/laboratorios/:id`, `POST /api/laboratorios` (`tecnico`), `PATCH /api/laboratorios/:id` (`tecnico`).
  - [ ] Implementar CRUD de Usuários: `GET /api/usuarios`, `POST /api/usuarios` (`tecnico`, criando conta no Supabase Auth + `public.usuarios`), `PATCH /api/usuarios/:id` (`tecnico`).
  - [ ] Configurar deploy inicial do backend na Vercel e validar `GET /api/health` em produção.
- **Critérios de aceite:** Todos os endpoints da seção 2 de `docs/CONTRATO_API.md` validados; duplicidade retorna `409 / 23505`; capacidade `<= 0` retorna `400 / 23514`; perfil sem permissão recebe `403`.

---

## Issue #3 — [Parte 3 — Backend] Reservas (Pontual/Recorrente), Disponibilidade, Auditoria, Analytics e Raio-X do PostgreSQL

**Labels:** `parte-3`, `backend`, `reservas`, `analytics`, `postgresql`  
**Branch:** `feat/parte-3-backend-reservas-analytics`  
**Dependências:** Issue #1 (Views/RPC no Supabase) e base da Issue #2 (`db.ts`, `auth.middleware.ts`, `pg-errors.ts`).

### 1. Instruções Gerais do Projeto
- **Objetivo:** Expor via API REST os grandes diferenciais de PostgreSQL do **SIGLab-UFS**: bloqueio `EXCLUDE` (`23P01`), recorrência atômica (`2–16 semanas`), disponibilidade com operador `&&`, auditoria imutável (`log_reservas`), views analíticas e simuladores ao vivo.
- **Monorepo:** Trabalhe exclusivamente em `backend/` (não altere `database/` nem `frontend/`).
- **Regras de negócio globais:** Janela seg–sáb `07:00–22:15`, duração `45 min–3h`, recorrência `2–16 semanas`, alteração/cancelamento apenas de reservas futuras, cancelamento com motivo obrigatório.
- **Contrato de integração:** Siga rigorosamente a Seção 3 de `docs/CONTRATO_API.md` e `docs/openapi.yaml`.
- **Fluxo Git:** Crie `feat/parte-3-backend-reservas-analytics` a partir da branch com a base da Parte 2 (ou `main` após merge da Parte 2); abra PR com `Closes #3`.

### 2. Instruções Específicas da Camada (`backend/`)
- **Stack:** Node.js 20+, TypeScript, Express, driver **`pg`** (SQL parametrizado) e middlewares da Parte 2.
- **Regra de ouro:** **Não reimplemente regras de conflito ou cálculos de views em JavaScript** — deixe o PostgreSQL executar o `EXCLUDE`, os triggers, a função `fn_criar_reserva_recorrente` e as `VIEWs`, apenas capturando e formatando respostas/erros via `error.middleware.ts`.
- **Auditoria:** Sempre use `withUserContext(req.usuario.id, ...)` nas rotas de escrita (`POST`/`PATCH` de reservas) para que o trigger grave corretamente `alterado_por` em `log_reservas`.

### 3. Instruções Específicas da Parte 3
- **Arquivos sob sua responsabilidade:**
  - `backend/src/routes/reservas.routes.ts`
  - `backend/src/routes/auditoria.routes.ts`
  - `backend/src/routes/analytics.routes.ts`
  - `backend/src/routes/postgres-xray.routes.ts`
- **Não mexer:** `auth.routes.ts`, `laboratorios.routes.ts`, `usuarios.routes.ts` (pertencem à Parte 2).
- **Checklist de tarefas:**
  - [ ] Implementar `GET /api/reservas` (lendo `vw_agenda_reservas` com filtros `laboratorio_id`, `usuario_id`, `status`, `de`, `ate`, `incluir_canceladas`) e `GET /api/reservas/:id`.
  - [ ] Implementar `GET /api/reservas/disponibilidade?inicio=...&fim=...` chamando `SELECT * FROM fn_verificar_disponibilidade($1, $2)`.
  - [ ] Implementar `POST /api/reservas` inserindo `tstzrange($inicio, $fim, '[)')` e retornando o registro da `vw_agenda_reservas` (deixando o trigger definir `status` e o `EXCLUDE` disparar `23P01`).
  - [ ] Implementar `POST /api/reservas/recorrentes` chamando `fn_criar_reserva_recorrente(...)` (2 a 16 semanas, rollback total em conflito).
  - [ ] Implementar `PATCH /api/reservas/:id/aprovar` (`tecnico` ou `professor`), `PATCH /api/reservas/:id/reagendar` (dono ou `tecnico`) e `PATCH /api/reservas/:id/cancelar` (dono ou `tecnico`, motivo obrigatório, suporte a `cancelar_serie` via `fn_cancelar_serie_reservas`).
  - [ ] Implementar `GET /api/auditoria` (filtros + paginação) e `GET /api/reservas/:id/auditoria`.
  - [ ] Implementar `GET /api/analytics/resumo` consultando `vw_ocupacao_laboratorios`, `vw_horarios_pico` e `vw_metricas_usuarios_perfis`.
  - [ ] Implementar `GET /api/postgres-xray/metadata` (consultando `pg_constraint`, `pg_trigger`, `pg_proc`, `pg_views`).
  - [ ] Implementar `POST /api/postgres-xray/simular-conflito` (tenta `INSERT` real conflitante e retorna o erro `23P01` capturado) e `POST /api/postgres-xray/simular-imutabilidade-log` (tenta `DELETE` real em `log_reservas` e retorna o bloqueio `P0001`).
- **Critérios de aceite:** Todos os endpoints da seção 3 de `docs/CONTRATO_API.md` respondem conforme o contrato; conflito real retorna `409 / 23P01`; recorrência conflitante não persiste nenhuma linha; simuladores do Raio-X executam comandos reais no Postgres.

---

## Issue #4 — [Parte 4 — Frontend] Auth Híbrida, Layout Base, CRUDs (Labs & Usuários), Agenda Visual e Fluxo de Reservas

**Labels:** `parte-4`, `frontend`, `ui`, `reservas`, `auth`  
**Branch:** `feat/parte-4-frontend-core-agenda`  
**Dependências:** `docs/CONTRATO_API.md` + esqueleto `/frontend` da Issue #1 (**desenvolve em paralelo às Partes 2 e 3 usando `VITE_USE_MOCKS=true`**).

### 1. Instruções Gerais do Projeto
- **Objetivo:** Construir a interface operacional do **SIGLab-UFS** de forma clara, intuitiva e pronta para demonstração ao vivo dos recursos de PostgreSQL.
- **Monorepo:** Trabalhe exclusivamente em `frontend/` (não altere `database/` nem `backend/`).
- **Regras de negócio globais:** Fuso `America/Maceio`, janela **segunda a sábado `07:00–22:15`** em **incrementos de 15 minutos** (permitindo digitação livre opcional para testar `CHECK`), duração `45 min–3h`, recorrência `2–16 semanas`, cancelamento de reservas futuras com motivo obrigatório.
- **Contrato de integração:** Toda chamada HTTP usa exclusivamente os tipos e endpoints de `docs/CONTRATO_API.md` / `frontend/src/types/api.ts`.
- **Fluxo Git:** Crie `feat/parte-4-frontend-core-agenda` a partir da `main` após merge da Parte 1; abra PR com `Closes #4`.

### 2. Instruções Específicas da Camada (`frontend/`)
- **Stack:** **React + Vite + TypeScript + Tailwind CSS** + React Router.
- **Setup local:** `cd frontend && cp .env.example .env && npm install && npm run dev` (sobe em `http://localhost:5173`).
- **Desenvolvimento paralelo sem esperar o Backend:** Use `VITE_USE_MOCKS=true` no `.env` para que `src/services/api.ts` responda com mocks fiéis ao `CONTRATO_API.md`. Quando o backend subir, basta definir `VITE_USE_MOCKS=false` e `VITE_API_URL=https://...`.
- **Tratamento de erros do Postgres na UI:** Sempre exibir banners/toasts claros quando `pgCode` vier preenchido (`23P01` conflito de horário, `23505` duplicidade, `23514` regra de horário/duração, `P0001` regra de negócio).
- **Deploy Vercel:** Projeto separado na Vercel apontando para o mesmo repositório com **Root Directory = `frontend`**.

### 3. Instruções Específicas da Parte 4
- **Arquivos sob sua responsabilidade:**
  - `frontend/src/contexts/AuthContext.tsx`
  - `frontend/src/components/layout/**` (Sidebar, Header, ProtectedRoute)
  - `frontend/src/pages/LoginPage.tsx`, `LaboratoriosPage.tsx`, `UsuariosPage.tsx`, `AgendaPage.tsx`, `ReservasPage.tsx`
  - `frontend/src/components/laboratorios/**`, `usuarios/**`, `agenda/**`
- **Não mexer:** `AuditoriaPage.tsx`, `DashboardPage.tsx`, `RaioXPostgresPage.tsx` e respectivas pastas de componentes (pertencem à Parte 5).
- **Checklist de tarefas:**
  - [ ] Implementar `AuthContext` (persistindo `accessToken` + `usuario`, injetando `Authorization: Bearer` no `api.ts`) e rotas protegidas.
  - [ ] Implementar `LoginPage` híbrida: e-mail/senha + 3 botões de preenchimento rápido ("Entrar como Técnico", "Entrar como Professor", "Entrar como Monitor").
  - [ ] Implementar `LaboratoriosPage`: listagem de D1, D2, D3, Hardware e novos labs + modal criar/editar + toggle `Ativo / Em manutenção` (visível para `tecnico`).
  - [ ] Implementar `UsuariosPage`: listagem com filtro por perfil/busca + modal criar/editar tratando erro `23505`.
  - [ ] Implementar `AgendaPage`: grade diária e semanal (`07:00–22:15`), filtro por laboratório, cores distintas por status (`confirmada`, `pendente`, `cancelada`), badge de série recorrente e bloco **"Consultar Disponibilidade Rápida"**.
  - [ ] Implementar **Modal de Nova Reserva**: abas "Pontual" e "Recorrente Semanal (2 a 16 semanas)" com seletor em incrementos de 15 min, prévia das datas geradas e destaque de erro `23P01` (inclusive apontando a semana conflitante no rollback).
  - [ ] Implementar `ReservasPage`: tabela filtrável, aba **"Pendências de Aprovação"** (botão Aprovar para `tecnico`/`professor`), modal de **Reagendar** e modal de **Cancelar** (motivo obrigatório + checkbox "Cancelar toda a série futura" quando recorrente).
- **Critérios de aceite:** Fluxo completo navegável com `VITE_USE_MOCKS=true` e pronto para conectar em `VITE_USE_MOCKS=false`; permissões visuais coerentes com os 3 perfis; `npm run build` sem erros.

---

## Issue #5 — [Parte 5 — Frontend] Auditoria, Dashboard Analítico, Aba "Raio-X do PostgreSQL", Integração Final e Deploy Vercel

**Labels:** `parte-5`, `frontend`, `analytics`, `auditoria`, `deploy`, `docs`  
**Branch:** `feat/parte-5-frontend-analytics-raiox`  
**Dependências:** `docs/CONTRATO_API.md` + esqueleto `/frontend` da Issue #1 (desenvolve em paralelo com `VITE_USE_MOCKS=true`; integração final após merge das Partes 2, 3 e 4).

### 1. Instruções Gerais do Projeto
- **Objetivo:** Entregar as telas de maior impacto técnico para a banca de Engenharia de Dados — rastreabilidade da auditoria imutável, gráficos alimentados pelas views SQL e demonstração ao vivo dos bloqueios do PostgreSQL — além da publicação final em produção.
- **Monorepo:** Trabalhe em `frontend/` e no `README.md` raiz na etapa final (não altere `database/` nem `backend/`).
- **Contrato de integração:** Consome exclusivamente `GET /api/auditoria`, `GET /api/reservas/:id/auditoria`, `GET /api/analytics/resumo`, `GET /api/postgres-xray/metadata` e os `POST` dos simuladores definidos em `docs/CONTRATO_API.md`.
- **Fluxo Git:** Crie `feat/parte-5-frontend-analytics-raiox` a partir da `main`; abra PR com `Closes #5`.

### 2. Instruções Específicas da Camada (`frontend/`)
- **Stack:** React + Vite + TypeScript + Tailwind CSS + biblioteca de gráficos (`recharts`) e ícones (`lucide-react`).
- **Setup local:** `cd frontend && cp .env.example .env && npm install && npm run dev`.
- **Modo paralelo:** Use `VITE_USE_MOCKS=true` enquanto o backend (Parte 3) é finalizado; na integração final, mude para `VITE_USE_MOCKS=false` apontando `VITE_API_URL` para o backend na Vercel.
- **Deploy Vercel:** Configurar projeto Vercel com **Root Directory = `frontend`**, Build Command `npm run build`, Output Directory `dist` e variável `VITE_API_URL` de produção.

### 3. Instruções Específicas da Parte 5
- **Arquivos sob sua responsabilidade:**
  - `frontend/src/pages/AuditoriaPage.tsx`, `DashboardPage.tsx`, `RaioXPostgresPage.tsx`
  - `frontend/src/components/auditoria/**`, `dashboard/**`, `raiox/**`
  - `README.md` (documentação final consolidada na raiz)
- **Não mexer:** Páginas/componentes da Parte 4 (apenas conectar o botão "Ver Histórico" de uma reserva ao componente reutilizável `AuditoriaDrawer` exportado por você).
- **Checklist de tarefas:**
  - [ ] Implementar `AuditoriaPage` e `AuditoriaDrawer` reutilizável: filtros por laboratório, ação (`criacao`, `mudanca_status`, `reagendamento`, `cancelamento`) e datas; visualização clara de antes → depois (status e período), autor e motivo.
  - [ ] Implementar `DashboardPage` consumindo `/api/analytics/resumo`:
    - 5 cards de KPIs (ocupação média %, reservas ativas, pendências, taxa de cancelamento %, total de horas).
    - Gráfico de barras de **Taxa de Ocupação (%) por Laboratório**.
    - **Mapa de Calor (Heatmap)** de horários de pico (Seg–Sáb × 07h–21h).
    - Gráfico por perfil (`professor`, `tecnico`, `monitor`) e tabela de **Ranking de Usuários**.
  - [ ] Implementar `RaioXPostgresPage`:
    - Abas com código SQL real (`Constraints`, `Triggers`, `Funções PL/pgSQL`, `Views`) vindo de `/api/postgres-xray/metadata`.
    - Botão **"Simular Conflito de Horário (`23P01`)"** exibindo o SQL executado, `pgCode: "23P01"`, `constraint` e resposta real do Postgres.
    - Botão **"Testar Imutabilidade do Log (`append-only`)"** exibindo o bloqueio real `P0001` do trigger.
    - Painel **"Últimos Eventos de Auditoria ao Vivo"** (top 15 de `log_reservas` com botão atualizar).
  - [ ] Integrar frontend + backend em produção na **Vercel** (`VITE_USE_MOCKS=false`), validar login dos 3 perfis, conflito `23P01`, recorrência, auditoria, dashboard e Raio-X sem erros de CORS.
  - [ ] Consolidar o `README.md` na raiz com arquitetura, nomes dos 5 integrantes, lista de recursos PostgreSQL demonstrados, URLs de produção e guia de execução local.
- **Critérios de aceite:** Todos os gráficos renderizam dados reais das views; ambos os simuladores do Raio-X exibem erros autênticos vindos do PostgreSQL; deploy Vercel funcional ponta a ponta e `README.md` completo.
