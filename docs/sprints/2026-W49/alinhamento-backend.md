# Alinhamento de Backend — SIGLab-UFS (`2026-W49`)

**Origem:** Sessão 1 de `grill-me` (10/10 perguntas concluídas em `2026-12-02`)  
**Status:** Acordado para implementação após conclusão dos alinhamentos de Frontend (UX + UI) e aprovação final.

---

## 1. Requisitos Confirmados
- Backend em **Node.js + TypeScript + Express + `pg` (SQL explícito) + `@supabase/supabase-js`**, estruturado para rodar localmente (`http://localhost:3001`) e como Vercel Serverless Function (`backend/api/index.ts`).
- Integração direta com o banco PostgreSQL já provisionado no Supabase (`siglab-ufs`, `sa-east-1`), sem criar novas migrations SQL nesta sprint.
- Todos os endpoints previstos em `docs/CONTRATO_API.md` + extensões acordadas abaixo (`POST /api/auth/refresh`, `POST /api/postgres-xray/simular-recorrencia-rollback`, paginação padronizada e filtros adicionais).

## 2. Decisões Fechadas (Acordadas com o Usuário)

| # | Tema | Decisão Acordada |
| :-: | :--- | :--- |
| 1 | **Validação (Express vs Postgres)** | **Validação completa com Zod no Express** espelhando as regras de negócio (`400 VALIDATION_ERROR` em entrada inválida), mantendo o PostgreSQL como camada de integridade garantida (`23P01`, `23505`, triggers `P0001` e `CHECK`s como defesa em profundidade). |
| 2 | **Sync Supabase Auth ↔ `public.usuarios`** | **Sincronização forte + compensação:** `POST /api/usuarios` exige `senhaInicial` (>= 8 chars), cria no Auth com `email_confirm: true` e executa `auth.admin.deleteUser` se o `INSERT` no Postgres falhar. `PATCH /api/usuarios/:id` sincroniza troca de `email` e aplica/revoga ban no Auth quando `ativo` muda. |
| 3 | **Login Híbrido & Refresh Token** | Adicionar **`POST /api/auth/refresh`** (`{ refreshToken }`) renovando sessão no Supabase Auth. Contas demo entram pelo fluxo real `POST /api/auth/login` com preenchimento rápido na UI. |
| 4 | **Simuladores do Raio-X PostgreSQL** | Implementar **3 simuladores ao vivo** em transações isoladas/resilientes (sempre com `ROLLBACK`, sem sujar o banco): `simular-conflito` (`23P01` com fallback de reserva futura temporária + `SAVEPOINT`), `simular-imutabilidade-log` (`P0001` via `DELETE` em `log_reservas`) e **`simular-recorrencia-rollback`** (`23P01` atômico via `fn_criar_reserva_recorrente` comprovando 0 linhas salvas). Liberados para usuários autenticados. |
| 5 | **Analytics vs Views SQL** | `GET /api/analytics/resumo` consulta **exclusivamente as 3 `VIEWs` existentes** (`vw_ocupacao_laboratorios`, `vw_horarios_pico`, `vw_metricas_usuarios_perfis`), sem novas migrations, retornando janela fixa de 30 dias (`janela_dias: 30`). |
| 6 | **Regras Finas de Reservas** | `tecnico` pode informar `usuario_id` opcional ao criar reserva pontual/recorrente (demais perfis usam `req.usuario.id`). Quando `monitor` reagenda reserva já `confirmada`, ela volta para `pendente`. Aprovar reserva não-`pendente` retorna `422 BUSINESS_RULE_VIOLATION`. `reagendar` propaga `motivo` via `SET LOCAL app.audit_reason`. `cancelar_serie` valida ownership (`dono` ou `tecnico`) antes de chamar `fn_cancelar_serie_reservas`. |
| 7 | **Conexão `pg` vs RLS** | RBAC e ownership aplicados nos middlewares/services do Express + `SET LOCAL app.current_user_id` nas transações de escrita para a auditoria automática. RLS permanece ativo no Supabase para acesso direto via PostgREST. |
| 8 | **Paginação e Filtros** | Padronizar paginação em **todos** os `GET` de listagem (`/laboratorios`, `/usuarios`, `/reservas`, `/auditoria`) com `{ data, pagination: { page, pageSize, totalItems, totalPages } }` (`page=1`, `pageSize=20` padrão, teto `200`, ou `500` em `/reservas` quando filtrado por `de`/`ate`). Adicionar filtros opcionais `alterado_por` (`/auditoria`), `grupo_recorrencia_id` e `busca` (`/reservas`). Atualizar `CONTRATO_API.md` e `openapi.yaml`. |
| 9 | **Arquitetura, Erros & Pool/CORS** | Camadas **`routes/` → `controllers/` → `services/` → `repositories/`** + `schemas/` (Zod), `config/`, `middlewares/`, `utils/`. Erros Postgres mapeados expõem `{ error, code, pgCode, constraint, detail }`; erros `500` nunca vazam stack/SQL/credenciais. Pool `pg` serverless (`max: 5`, SSL, `SET LOCAL` dentro de `BEGIN/COMMIT`). CORS lê `CORS_ORIGIN` + `*.vercel.app`. |
| 10 | **Testes, Ambiente & Branch** | **Vitest + Supertest** com testes unitários (`pg-errors`, Zod, `auth.middleware`/RBAC, `services`) e testes de integração HTTP contra o Supabase real (com limpeza/rollback). Copiar `.env` locais para o worktree (mantidos fora do Git), desenvolver consolidado em `reserva_ufs_planejamento_desenvolvimento`, e deixar deploy Vercel para etapa posterior à validação local. |

## 3. Premissas & Propostas Técnicas Adotadas
- **Proposta:** manter `docs/CONTRATO_API.md`, `docs/openapi.yaml`, `backend/src/types/api.ts` e `frontend/src/types/api.ts` sincronizados logo no início do `sprint-development` com as mudanças acordadas (paginação padronizada, `/auth/refresh` e `/postgres-xray/simular-recorrencia-rollback`).
- **Proposta:** todos os timestamps parseados/validados considerando explicitamente o fuso `America/Maceio` (UTC-3) para que o Zod e as `CHECK`s do Postgres tenham exatamente a mesma interpretação de dia da semana (Seg–Sáb) e horário (`07:00–22:15`).

## 4. Questões Em Aberto
- Nenhuma pendência bloqueante para o backend. *(Ajustes de `pageSize` padrão se necessários podem ser feitos facilmente via constante configurável.)*

## 5. Riscos e Tradeoffs
- **Validação Zod antes do Postgres (Decisão #1):** evita round-trips desnecessários e melhora segurança/UX, mas impede que erros puramente de faixa horária ou `capacidade <= 0` cheguem ao `CHECK` (`23514`) pela rota comum — mitigado pela demonstração real de `23P01`/`P0001` nas rotas de conflito/recorrência e pelos 3 simuladores ao vivo no Raio-X.
- **Testes de integração contra o Supabase real (Decisão #10):** podem sujar o banco se um teste abortar no meio — mitigado usando dados claramente prefixados (`[TEST]`) e `afterEach`/`afterAll` garantindo limpeza ou transações revertidas.
- **Compensação `auth.admin.deleteUser` (Decisão #2):** em falha de rede simultânea após criar no Auth, há risco residual mínimo — mitigado com `try/catch` dedicado e log estruturado de erro compensatório.

## 6. Plano de Implementação Sugerido (Backend — Issues #2 e #3)
1. Atualizar contrato (`CONTRATO_API.md`, `openapi.yaml`, `types/api.ts`), adicionar `zod`, `vitest`, `supertest`, `@types/supertest` e copiar `.env` para o worktree.
2. **Issue #2 (Core + CRUDs):** `config/` (`env`, `db`, `supabase`, `cors`), `utils/pg-errors.ts`, `middlewares/` (`auth`, `validate`, `error`), e fluxo completo `routes → controllers → services → repositories` para `health`, `auth`, `laboratorios` e `usuarios`.
3. **Issue #3 (Reservas + Auditoria + Analytics + Raio-X):** fluxo completo em camadas para `reservas`, `auditoria`, `analytics` e `postgres-xray` (3 simuladores + catálogo SQL).
4. **Verificação:** executar `npm run typecheck`, `npm run build` e `npm test` (unitários + integração real no Supabase).
