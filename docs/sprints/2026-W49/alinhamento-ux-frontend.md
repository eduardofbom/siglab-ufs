# Alinhamento de UX do Frontend — SIGLab-UFS (`2026-W49`)

**Origem:** Sessão 2 de `grill-me` (10/10 perguntas concluídas em `2026-12-03`)  
**Status:** Acordado para implementação após fechamento da Sessão 3 (Identidade Visual / UI) e aprovação final.

---

## 1. Requisitos Confirmados
- SPA em **React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + React Router 7 + Recharts + Lucide Icons**.
- 8 rotas completas: `/login`, `/dashboard`, `/agenda`, `/reservas`, `/laboratorios`, `/usuarios`, `/auditoria`, `/raio-x-postgres`.
- Integração direta com a API REST real do backend (com suporte mantido a `VITE_USE_MOCKS=true` nos mocks atualizados).
- Fuso horário padronizado em `America/Maceio` (UTC-3) em todos os seletores, grades, tooltips e tabelas.

## 2. Decisões Fechadas (Acordadas com o Usuário)

| # | Tema | Decisão Acordada |
| :-: | :--- | :--- |
| 1 | **Landing & Visibilidade por Perfil** | **Landing personalizada:** `tecnico` → `/dashboard`; `professor` e `monitor` → `/agenda`. **Menu e rotas estritamente filtrados:** `tecnico` vê os 7 módulos; `professor` vê tudo exceto `Usuários` (`Laboratórios` em modo consulta); `monitor` vê `Agenda`, `Reservas`, `Laboratórios` (consulta), `Dashboard` e `Raio-X Postgres` (sem `Usuários` nem `Auditoria` global). |
| 2 | **Login Híbrido & Troca Demo** | Em `/login`: formulário real e-mail/senha + 3 cards das contas demo autenticando em **1 clique** via `POST /api/auth/login` real. Logado: menu do usuário inclui seção discreta **"Trocar conta demo"** para alternar entre os 3 perfis em 1 clique durante a banca. |
| 3 | **Agenda Visual (`AgendaPage`)** | **Visão Semanal** por padrão (`Seg–Sáb`, `07:00–22:15`, seletor de laboratório ou Todos) + alternância para **Visão Diária multi-laboratório** (`D1`, `D2`, `D3`, `Hardware` lado a lado). Clique em slot livre abre Nova Reserva pré-preenchida; clique em reserva abre painel de detalhes/ações; toggle "Mostrar canceladas" desligado por padrão. |
| 4 | **Modal de Nova Reserva** | Modal único com abas **Pontual** e **Recorrente Semanal (2–16 semanas)**; horários guiados em incrementos de 15 min com cálculo/validação de duração em tempo real; banner contextual de auto-status (`confirmada` vs `pendente`); seletor opcional *"Agendar em nome de"* apenas para `tecnico`; prévia visual das datas geradas e destaque exato da semana conflitante em erro `23P01`. |
| 5 | **Busca Rápida de Disponibilidade** | Painel expansível no topo da `AgendaPage` (recolhido por padrão). Permite informar data + início + fim, exibe cards por laboratório com motivo real do Postgres e botão **"Reservar este lab"** nos livres (abrindo o Modal de Nova Reserva já preenchido). |
| 6 | **Gestão de Reservas (`ReservasPage`)** | 3 abas (**Todas**, **Minhas Reservas**, **Pendências de Aprovação**) com badge contador na aba e na sidebar para `tecnico`/`professor`. **Aprovar exige modal de confirmação.** Modal de Reagendar exibe aviso explícito ao `monitor` quando reserva `confirmada` voltará para `pendente`. Modal de Cancelar exige motivo (>= 3 chars) + checkbox *"Cancelar toda a série futura"* em séries. Reservas passadas/canceladas mantêm apenas **"Ver Histórico"**. Paginação padronizada em todas as listagens. |
| 7 | **Erros do PostgreSQL & Toasts** | Alerta amigável no formulário/modal acompanhado de badge técnico compacto (`PostgreSQL 23P01`, `23505`, `P0001`, etc.) e botão **"Ver detalhes técnicos"** expandindo `constraint` e `detail`. Feedbacks positivos e avisos rápidos via **toasts**. |
| 8 | **Auditoria Global & `AuditoriaDrawer`** | `AuditoriaPage` em tabela paginada com coluna de diff visual (`antes → depois`), filtros (lab, ação, autor, `#reserva`, período) e selo *append-only*. `AuditoriaDrawer` lateral em timeline vertical cronológica acessível a todos os perfis (com link *"Ver na Auditoria Global"* para `tecnico`/`professor`). |
| 9 | **Dashboard Analítico (`DashboardPage`)** | **Analítico + acionável:** selo *"Fonte: Views SQL PostgreSQL • Janela de 30 dias"* + botão Atualizar; card KPI de Pendências clicável indo para `/reservas` na aba Pendências; barras de ocupação clicáveis indo para `/agenda` filtrada por lab; Heatmap (`Seg–Sáb × 07h–21h`) com legenda e tooltips ricos; gráfico por perfil + tabela de Ranking de Usuários. |
| 10 | **Raio-X do PostgreSQL & Responsividade** | 3 blocos verticais na `RaioXPostgresPage`: (1) **3 Simuladores ao Vivo** lado a lado com console estruturado; (2) Catálogo SQL real em abas (`Constraints`, `Triggers`, `Funções PL/pgSQL`, `Views`) com busca e **"Copiar SQL"**; (3) Feed ao vivo dos últimos 15 eventos de `log_reservas` com botão Atualizar e toggle de auto-refresh (10s). Responsividade **Desktop-first** (`1280px+` para projetor) com adaptação funcional em tablet/mobile (sidebar em drawer, scroll horizontal suave em tabelas/grade). |

## 3. Premissas & Propostas Técnicas Adotadas
- **Proposta:** renovação silenciosa de token no `api.ts` usando `POST /api/auth/refresh` ao receber `401` (com fila única para evitar múltiplos refreshes simultâneos) e redirecionamento limpo para `/login` caso o refresh também falhe.
- **Proposta:** manter estado de filtros relevantes em query string da URL (`?laboratorio_id=1`, `?aba=pendentes`, `?reserva_id=42`) para permitir a navegação acionável vinda do Dashboard e do `AuditoriaDrawer`.
- **Proposta:** desabilitar `VITE_USE_MOCKS` por padrão no `.env` do worktree assim que o backend estiver pronto, mantendo `mockData.ts` atualizado com o novo contrato paginado.

## 4. Questões Em Aberto
- Identidade visual, paleta, tipografia, estilo da sidebar/login e sistema visual de componentes — a definir agora na **Sessão 3 de Grill-Me (UI / Identidade Visual)**.

## 5. Riscos e Tradeoffs
- **Auto-refresh opcional (10s) no feed do Raio-X:** pode gerar tráfego extra se esquecido aberto — mitigado vindo **desligado por padrão** e pausando automaticamente ao sair da aba (`visibilitychange` / unmount).
- **Modal de confirmação em Aprovar (Decisão #6):** adiciona 1 clique na fila de pendências, mas previne aprovações acidentais de monitoria e reforça confiança operacional.
- **Cálculo de fuso `America/Maceio` no navegador:** navegadores em outro fuso podem deslocar horários se usarem `new Date().getHours()` puro — mitigado centralizando toda formatação/montagem ISO em um utilitário `src/utils/datetime.ts` fixado em `America/Maceio` (`-03:00`).

## 6. Plano de Implementação Sugerido (Frontend — Issues #4 e #5)
1. **Fundação:** `types/api.ts`, `utils/datetime.ts`, `services/api.ts` (com auto-refresh JWT), `contexts/AuthContext.tsx`, `contexts/ToastContext.tsx`, `components/ui/` (erros `PgErrorAlert`, modais, paginação, badges) e `components/layout/` (Sidebar filtrada por perfil, Header com troca demo, `ProtectedRoute`).
2. **Issue #4:** `LoginPage`, `LaboratoriosPage`, `UsuariosPage`, `AgendaPage` (Semanal/Diária + Painel de Disponibilidade + Modal de Reserva Pontual/Recorrente + Detalhe da Reserva) e `ReservasPage` (3 abas + modais Aprovar/Reagendar/Cancelar).
3. **Issue #5:** `AuditoriaDrawer` (integrado à Agenda e Reservas), `AuditoriaPage`, `DashboardPage` (KPIs acionáveis, barras Recharts, Heatmap, Perfis + Ranking) e `RaioXPostgresPage` (3 simuladores, catálogo SQL e feed ao vivo).
4. **Verificação:** `npm run typecheck`, `npm run build` e validação ponta a ponta navegando pelos 3 perfis contra o backend real.
