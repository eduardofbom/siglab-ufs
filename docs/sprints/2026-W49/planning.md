# Sprint Planning — SIGLab-UFS (`2026-W49`)

> **Status de Aprovação:** `Aprovado` — todas as 3 sessões de `grill-me` foram concluídas (`alinhamento-backend.md`, `alinhamento-ux-frontend.md`, `alinhamento-ui-frontend.md`) e o usuário autorizou o início do `sprint-development` em `2026-12-03`.

---

## 1. Identificação da Sprint

| Campo | Valor |
| :--- | :--- |
| **Sprint ID** | `2026-W49` *(padrão ISO-week; ajustável se o time adotar outro identificador)* |
| **Período de Referência** | `2026-11-30` a `2026-12-04` *(início desta sessão em `2026-12-02`)* |
| **Repositório / Worktree** | `siglab-ufs` — branch `reserva_ufs_planejamento_desenvolvimento` (base `main` @ `7b6daaf`) |
| **Origem / Contexto** | Fork lógico da sessão *"Sistema de Reserva UFS PostgreSQL"* (Parte 1 — Database/Supabase já concluída e validada com 9/9 testes em `verify_postgres.sql`) |
| **Documentos de Contrato** | `docs/REQUISITOS.md`, `docs/PLANO_IMPLEMENTACAO.md`, `docs/CONTRATO_API.md`, `docs/openapi.yaml`, `docs/DICIONARIO_DADOS.md`, `docs/ISSUES_DIVISAO_GRUPO.md` |

---

## 2. Sprint Goal

Entregar o **SIGLab-UFS completo de ponta a ponta (Backend REST + Frontend SPA)** integrado ao banco PostgreSQL real no Supabase (`siglab-ufs`), demonstrando de forma funcional, verificável e pronta para apresentação acadêmica todos os diferenciais do PostgreSQL (`EXCLUDE` `23P01`, janela/duração `CHECK` `23514`, recorrência atômica 2–16 semanas, triggers de auto-status e auditoria `append-only`, RLS, 4 views analíticas e painel interativo **Raio-X do PostgreSQL**).

**Critério mensurável de encerramento:** todos os endpoints do `docs/CONTRATO_API.md` respondendo sobre o Supabase real, todas as 8 rotas do frontend (`Login`, `Agenda`, `Reservas`, `Laboratórios`, `Usuários`, `Auditoria`, `Dashboard`, `Raio-X Postgres`) operacionais ponta a ponta sem mocks, `typecheck` e `build` limpos em `backend/` e `frontend/`, e suíte de verificação automatizada/manual comprovando os fluxos dos 3 perfis (`tecnico`, `professor`, `monitor`) e bloqueios reais do SGBD.

---

## 3. Baseline do Repositório (Evidência Observada)

- **Branch atual:** `reserva_ufs_planejamento_desenvolvimento` (árvore de trabalho limpa, sincronizada com `main` em `7b6daaf`).
- **Parte 1 (`database/` + Supabase):** concluída e mesclada (`ce25ec2`). Banco ativo em `sa-east-1` com 7 migrations, 4 laboratórios, 8 usuários (3 contas demo no Supabase Auth), 52 reservas e 61 registros em `log_reservas`.
- **Backend (`backend/`):** esqueleto mínimo em Express + TypeScript + `pg` + `@supabase/supabase-js` (`src/app.ts` contém apenas `/api/health` estático e comentários `TODO`). Scripts atuais em `backend/package.json`: `dev`, `build`, `start`, `typecheck`. **Não há script de testes nem linter configurado ainda.**
- **Frontend (`frontend/`):** esqueleto em React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + React Router 7 + Recharts + Lucide (`src/App.tsx` contém apenas placeholders e `src/services/api.ts` possui suporte inicial a `VITE_USE_MOCKS=true`). Scripts atuais em `frontend/package.json`: `dev`, `build`, `preview`, `typecheck`. **Não há script de testes nem linter configurado ainda.**
- **Ambiente local do worktree:** `backend/.env` e `frontend/.env` não estão presentes neste worktree (existem no diretório principal `/home/eduardo/Documentos/GitHub/siglab-ufs/`).

---

## 4. Capacidade e Premissas

| Item | Definição / Premissa |
| :--- | :--- |
| **Modo de Execução** | Implementação full-stack assistida (Partes 2, 3, 4 e 5 consolidadas nesta sprint/worktree), mantendo a separação modular definida nas Issues `#2` a `#5`. |
| **Capacidade / Reserva** | `Unknown` (horas exatas do responsável não informadas). Alocação planejada reservando **~20–25%** do ciclo para alinhamento prévio (`grill-me`), testes integrados, revisão independente (`sew-code-review`) e fechamento (`sew-closing`). |
| **Portões Obrigatórios antes de Codar** | 1) `grill-me` Backend (10 perguntas); 2) `grill-me` UX Frontend (10 perguntas); 3) `grill-me` Identidade Visual/UI Frontend; 4) Aprovação explícita para iniciar `sprint-development`. |
| **Imutabilidade do Banco** | O schema da Parte 1 já está em produção no Supabase. Qualquer ajuste em `database/` só ocorre mediante decisão explícita no `grill-me` de Backend e nova migration versionada (`008_...`). |

---

## 5. Tarefas Selecionadas (Backlog da Sprint)

> Os IDs abaixo referenciam diretamente as Issues já abertas em `docs/ISSUES_DIVISAO_GRUPO.md` (nenhum ID artificial foi inventado).

| Task ID | Área | Resultado Esperado (1 frase) | Nível de Investigação | Responsável | Esforço Relativo (Base) | Sinal de Aceite |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| **Issue #2** *(Parte 2 — Backend Core & CRUDs)* | `backend/` | Implementar pool `pg` + `withUserContext`, CORS dinâmico, Auth/RBAC via Supabase JWT, tradutor global de `SQLSTATE`, `/api/health`, `/api/auth/*`, `/api/laboratorios/*` e `/api/usuarios/*`. | **Level 2** *(Auth, RBAC, pooling serverless, contrato de erros Postgres)* | `Unknown` *(a confirmar: Eduardo / Agente)* | **Médio-Alto** *(infra base + 4 grupos de rotas + sync Supabase Auth)* | Endpoints da Seção 2 do `CONTRATO_API.md` validados; `23505` -> `409`, `23514` -> `400`, RBAC -> `403`, `typecheck`/`build` verdes. |
| **Issue #3** *(Parte 3 — Backend Reservas, Auditoria, Analytics & Raio-X)* | `backend/` | Implementar `/api/reservas/*` (pontual, recorrente 2–16 sem, disponibilidade `&&`, aprovar, reagendar, cancelar/série), `/api/auditoria/*`, `/api/analytics/resumo` e `/api/postgres-xray/*` (metadata + simuladores reais). | **Level 2** *(transações, `SET LOCAL`, RPCs PL/pgSQL, views, simuladores seguros)* | `Unknown` *(a confirmar: Eduardo / Agente)* | **Alto** *(regras temporais + 4 views + simuladores reais no SGBD)* | Endpoints da Seção 3 do `CONTRATO_API.md` validados; `23P01` -> `409`; rollback atômico em recorrência comprovado; simuladores executam SQL real no Postgres. |
| **Issue #4** *(Parte 4 — Frontend Core, CRUDs, Agenda & Reservas)* | `frontend/` | Implementar `AuthContext` híbrido, Login com 3 perfis demo, layout/navegação, telas CRUD de Laboratórios e Usuários, Agenda Visual (`07:00–22:15`, disponibilidade `&&`) e Gestão de Reservas (pontual/recorrente, aprovar, reagendar, cancelar). | **Level 2** *(estado de autenticação, calendário/fuso `America/Maceio`, UX de erros `SQLSTATE`)* | `Unknown` *(a confirmar: Eduardo / Agente)* | **Alto** *(5 páginas + modais complexos + responsividade/UX)* | Fluxo completo dos 3 perfis navegável conectado à API real (e compatível com mocks), tratamento visual de `pgCode`, `typecheck`/`build` verdes. |
| **Issue #5** *(Parte 5 — Frontend Auditoria, Dashboard, Raio-X & Integração Final)* | `frontend/` + `README.md` | Implementar `AuditoriaPage` + `AuditoriaDrawer`, `DashboardPage` (KPIs, ocupação %, heatmap Seg–Sáb × 07h–21h, ranking), `RaioXPostgresPage` (SQL real, simuladores `23P01` e `append-only`, feed ao vivo) e validação integrada ponta a ponta. | **Level 2** *(visualização de dados, integração end-to-end, demonstração didática)* | `Unknown` *(a confirmar: Eduardo / Agente)* | **Médio-Alto** *(3 páginas analíticas/didáticas + integração E2E)* | Gráficos exibem dados reais das 4 views; simuladores do Raio-X exibem erros autênticos do Postgres; integração completa sem erros de CORS/console. |

---

## 6. Itens Explicitamente Postergados (Deferred)

| Item | Motivo do Adiamento | Sprint / Momento Proposto |
| :--- | :--- | :--- |
| **Deploy efetivo na Vercel (produção `backend` + `frontend`)** | Depende de confirmação de conta/projetos Vercel e variáveis de ambiente de produção; escopo inicial foca entrega 100% validada localmente contra o Supabase real. *(Pode ser reincorporado caso o usuário confirme durante o alinhamento.)* | Fechamento da `2026-W49` ou `2026-W50` |
| **Notificações por e-mail / webhooks** | Fora do escopo fechado em `docs/REQUISITOS.md` v1.0. | Pós-entrega da disciplina |
| **Integração SSO institucional (SIGAA/UFS)** | Substituída por autenticação híbrida Supabase Auth + 3 contas demo conforme RF-01. | Pós-entrega da disciplina |
| **Exportação de relatórios PDF/CSV** | Não prevista no contrato atual (`CONTRATO_API.md` v1.0). | Backlog futuro (`Unknown`) |

---

## 7. Prioridades e Sequenciamento

1. **Portão 0 — Alinhamento (`grill-me`):**
   - Sessão 1: **Backend** (10 perguntas técnicas — fechar detalhes de validação, transações, pooling, views, simuladores, testes e segurança).
   - Sessão 2: **UX do Frontend** (10 perguntas — fluxos críticos, agenda diária/semanal, feedback de erros Postgres, navegação, permissões por perfil, estados vazios/carregamento).
   - Sessão 3: **Identidade Visual / UI do Frontend** (paleta institucional/moderna, tipografia, densidade, componentes, dark/light mode, visual do Raio-X e Heatmap).
2. **Fase 1 — Issue #2 (Backend Core + CRUDs):** fundação obrigatória (`db.ts`, `supabase.ts`, `cors.ts`, `pg-errors.ts`, middlewares de auth/erro, `/health`, `/auth`, `/laboratorios`, `/usuarios`).
3. **Fase 2 — Issue #3 (Backend Reservas + Auditoria + Analytics + Raio-X):** depende diretamente da Fase 1; conclui 100% da API REST real.
4. **Fase 3 — Issue #4 (Frontend Core + CRUDs + Agenda + Reservas):** consome diretamente a API real (mantendo tipagem estrita e coerência com mocks).
5. **Fase 4 — Issue #5 (Frontend Auditoria + Dashboard + Raio-X + Integração E2E):** conecta `AuditoriaDrawer` às reservas da Fase 3, fecha telas analíticas/didáticas e atualiza `README.md`.
6. **Fase 5 — Validação, Revisão Independente e Fechamento:** execução de testes/builds, `sew-code-review` e `sew-closing`.

---

## 8. Dependências

- **Banco Supabase (`siglab-ufs`):** deve permanecer ativo e acessível via `DATABASE_URL` e chaves `SUPABASE_*`.
- **Variáveis `.env` no worktree:** copiar/configurar `backend/.env` e `frontend/.env` no worktree antes de executar testes integrados (sem jamais commitar segredos).
- **Ordem interna no Backend:** Issue #3 depende dos helpers (`withUserContext`, `auth.middleware`, `error.middleware`, `pg-errors`) da Issue #2.
- **Ordem interna no Frontend:** `AuditoriaDrawer` (Issue #5) integra-se ao botão "Ver Histórico" de `ReservasPage` / `AgendaPage` (Issue #4).
- **Decisões pendentes (`Unknown`) a resolver nos `grill-me`:** descritas na Seção 9 e 11.

---

## 9. Riscos, Lacunas Encontradas na Documentação e Mitigações

| Risco / Lacuna Identificada na Análise Real do Código | Severidade | Mitigação Planejada |
| :--- | :---: | :--- |
| **Descompasso entre `?dias=30` no `CONTRATO_API.md` e `vw_ocupacao_laboratorios` (`007_analytical_views.sql`):** a view fixa `NOW() - 30 days` a `NOW() + 30 days`, sem parametrização dinâmica. | **Média** | Alinhar no `grill-me` de Backend se a API usa estritamente a view (30d) ou suporta janelas alternativas sem violar o objetivo didático das views. |
| **Simulador `POST /api/postgres-xray/simular-conflito` colidindo com trigger de passado (`P0001`) em vez de `EXCLUDE` (`23P01`):** `fn_validar_e_preparar_reserva` executa `BEFORE INSERT` e bloqueia reservas com `lower(periodo) <= NOW()`. | **Alta** | Alinhar no `grill-me` de Backend a estratégia segura (selecionar reserva futura ativa ou executar em transação com `ROLLBACK` garantindo disparo real de `23P01` sem poluir o banco). |
| **Consistência entre Supabase Auth e `public.usuarios` em `POST`/`PATCH /api/usuarios`:** falha no `INSERT` SQL (ex.: matrícula duplicada `23505`) pode deixar usuário órfão no Auth. | **Alta** | Definir ação compensatória (`auth.admin.deleteUser`) e política de sincronização de `ativo`/`email` no `grill-me` de Backend. |
| **Ausência de suíte de testes configurada em `backend/package.json` e `frontend/package.json`:** apenas `typecheck` e `build` existem hoje. | **Média** | Definir stack mínima de testes (ex.: Vitest/Supertest ou `node --test`) no `grill-me` de Backend para validar regras críticas e tradução de `SQLSTATE`. |
| **Fuso horário `America/Maceio` (UTC-3) no Frontend vs UTC no Postgres:** conversões erradas de data/hora geram violações `23514` inesperadas ou deslocamento visual na grade semanal. | **Alta** | Padronizar utilitário único de data/hora com offset `-03:00` explícito e validar casos de borda (`07:00`, `22:15`, sábado, domingo). |
| **Pooling `pg` em ambiente serverless (Vercel) vs local:** excesso de conexões ou incompatibilidade de `SET LOCAL` / SSL. | **Média** | Configurar pool enxuto, SSL compatível com Supabase e `SET LOCAL` sempre dentro de transação explícita (`BEGIN`/`COMMIT`). |
| **Conflito de permissões em `cancelar_serie`:** `fn_cancelar_serie_reservas` recebe apenas `grupo_recorrencia_id` e `motivo`; backend precisa garantir ownership/RBAC antes de invocá-la. | **Alta** | Checar pertencimento da reserva/série (`usuario_id === req.usuario.id || perfil === 'tecnico'`) antes da chamada à RPC. |

---

## 10. Entregáveis Esperados e Evidências de Validação

### Entregáveis
1. Documentos de planejamento e alinhamento em `docs/sprints/2026-W49/`.
2. Backend REST completo em `backend/src/` aderente a `docs/CONTRATO_API.md` e `docs/openapi.yaml`.
3. Frontend SPA completo em `frontend/src/` com as 8 páginas funcionais e tratamento de erros do PostgreSQL.
4. `README.md` raiz atualizado com instruções reais e arquitetura final.

### Comandos Reais de Validação do Repositório
- Backend:
  - `cd backend && npm run typecheck`
  - `cd backend && npm run build`
  - Testes automatizados: `Unknown` *(runner e escopo a definir no `grill-me` de Backend)*
- Frontend:
  - `cd frontend && npm run typecheck`
  - `cd frontend && npm run build`
  - Testes automatizados / verificação visual: `Unknown` *(a definir nos `grill-me` de Frontend)*
- Banco (regressão somente se houver alteração SQL):
  - `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/scripts/verify_postgres.sql`

---

## 11. Handoff e Decisões Pendentes antes da Implementação

Todas as 4 tarefas selecionadas (**Issues #2, #3, #4 e #5**) foram classificadas como **Level 2** por cruzarem fronteiras de banco de dados, segurança (Auth/RBAC), regras temporais e interface rica.

Antes de iniciar qualquer escrita de código (`sprint-development`), serão executadas as **3 sessões de `grill-me`** solicitadas:
1. **Grill-Me Backend (10 perguntas):** validar contratos finos, validações API vs Postgres, consistência Auth/DB, simuladores Raio-X, analytics `?dias`, pooling/CORS, segurança de erros e estratégia de testes.
2. **Grill-Me UX Frontend (10 perguntas):** validar jornada dos 3 perfis, agenda semanal/diária, criação pontual/recorrente, exibição de erros `SQLSTATE`, auditoria/dashboard e Raio-X interativo.
3. **Grill-Me Identidade Visual / UI Frontend:** alinhar estética, sistema de cores, tipografia, densidade, componentes e assinatura visual do SIGLab-UFS.

**Decisões humanas necessárias antes do `sprint-development`:**
- Confirmar o Sprint ID (`2026-W49`) e se a implementação será consolidada nesta branch (`reserva_ufs_planejamento_desenvolvimento`) ou fatiada por branches de parte.
- Concluir e aprovar os acordos das 3 sessões de `grill-me`.
- Autorizar explicitamente o início da fase de desenvolvimento.
