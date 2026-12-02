# Divisão do Projeto SIGLab-UFS — 5 Issues Detalhadas + Mensagem para WhatsApp

Este documento contém:
1. **Mensagem pronta para enviar no grupo do WhatsApp** explicando o projeto e a divisão em 5 partes.
2. **Os 5 textos completos das Issues** prontos para criar no GitHub (`eduardofbom/siglab-ufs`).

---

## Mensagem Pronta para o Grupo do WhatsApp

> Copie e cole o bloco abaixo no grupo do WhatsApp:

```text
Fala pessoal! Organizei a proposta completa do nosso projeto de Engenharia de Dados — *SIGLab-UFS* (Sistema de Reserva dos Laboratórios D1, D2, D3 e Hardware + cadastro de novos labs).

O foco principal é demonstrar domínio de *PostgreSQL* (hospedado no Supabase) com frontend/backend integrados na Vercel. Entre os diferenciais técnicos no Postgres que vamos apresentar:
• Bloqueio nativo de conflito de horário via `tstzrange` + `btree_gist` + constraint `EXCLUDE` (erro `23P01`)
• Reservas pontuais e recorrentes semanais em transação atômica (tudo ou nada em PL/pgSQL)
• Auditoria automática e imutável (append-only) via triggers
• Controle de acesso por perfil (professor, técnico, monitor) com RLS + login híbrido (3 contas de teste rápidas)
• Views analíticas (taxa de ocupação, mapa de calor de horários de pico, ranking e cancelamentos)
• Aba "Raio-X do PostgreSQL" pra provar ao vivo na apresentação os bloqueios e triggers funcionando

Dividi o projeto em *5 partes equilibradas* (1 pra cada integrante), cada uma com sua parte de PostgreSQL bem clara pra todo mundo ter o que defender na apresentação e sem conflito de código no Git:

1️⃣ *Parte 1 — Fundação PostgreSQL (DDL Core, `tstzrange`/`EXCLUDE`, Índices, Setup do Repo e Dicionário de Dados)*
Base do projeto + criação das 4 tabelas, constraints de horário (07:00–22:15, 45min–3h), `EXCLUDE` anti-conflito e documentação do DER.

2️⃣ *Parte 2 — PL/pgSQL (Triggers, Auditoria Imutável, Recorrência Atômica, RLS/Auth e Seed Realista)*
Triggers de auditoria e regras de perfil (monitor cria pendente; prof/técnico já confirma), função atômica de reserva semanal, segurança RLS e massa de dados (~50 reservas) pro banco já nascer rico.

3️⃣ *Parte 3 — API REST, Tradução de Erros SQLSTATE, Login Híbrido e CRUDs de Laboratórios & Usuários*
Endpoints da API, tratamento bonito dos erros do Postgres (`23P01`, `23505`, `23514`), tela de login com botões rápidos pros 3 perfis e telas de cadastro/edição de laboratórios e usuários.

4️⃣ *Parte 4 — Agenda Visual, Gestão de Reservas (Pontual/Recorrente) e Tela de Auditoria*
Calendário/grade dos laboratórios, criação de reservas avulsas e semanais, aprovação de pendências, reagendamento, cancelamento com motivo e visualização da linha do tempo de auditoria (`log_reservas`).

5️⃣ *Parte 5 — Views Analíticas SQL, Dashboard, Aba "Raio-X do PostgreSQL" e Deploy Final na Vercel*
Views SQL (CTEs, `generate_series`, Window Functions), gráficos de ocupação/horários de pico, simuladores ao vivo de conflito (`23P01`) e log imutável, deploy na Vercel e README final.

Quem quer ficar com qual parte? Assim que fecharmos quem pega cada número, já abrimos as 5 issues no GitHub e cada um trabalha na sua branch! 🚀
```

---

# As 5 Issues Detalhadas para o GitHub

---

## Issue #1 — [Parte 1] Fundação PostgreSQL (DDL Core, `tstzrange`/`EXCLUDE`, Índices), Bootstrap do Projeto e Dicionário de Dados

**Labels sugeridas:** `parte-1`, `database`, `postgresql`, `setup`, `docs`  
**Branch sugerida:** `feat/parte-1-schema-core`  
**Dependências:** Nenhuma (esta issue destrava as demais partes).

### Objetivo
Estruturar o esqueleto inicial da aplicação (Next.js App Router + TypeScript + Tailwind + conexão com Supabase) e implementar a fundação do banco de dados PostgreSQL no Supabase, garantindo as regras estruturais e temporais diretamente no DDL.

### Recursos de PostgreSQL em Destaque
- Extensão `btree_gist`
- Tipos `ENUM` (`perfil_usuario`, `tipo_laboratorio`, `status_reserva`, `tipo_evento_log`)
- Chaves primárias modernas com `GENERATED ALWAYS AS IDENTITY`
- Tipo `TSTZRANGE` padronizado como `[)` + constraint `EXCLUDE USING gist` com filtro parcial `WHERE (status <> 'cancelada')`
- Constraints `CHECK` para janela de funcionamento (`07:00`–`22:15` em `America/Maceio`), mesmo dia civil e duração (`45 minutes` a `3 hours`)
- Índices estratégicos (GiST + B-Tree parciais e compostos)

### Escopo e Tarefas
- [ ] Inicializar projeto Next.js (App Router + TypeScript + Tailwind CSS) na raiz do repositório com `.env.example` documentado.
- [ ] Configurar layout base (`src/components/layout/`) com menu de navegação para as páginas do sistema (`/agenda`, `/reservas`, `/laboratorios`, `/usuarios`, `/auditoria`, `/dashboard`, `/raio-x-postgres`).
- [ ] Criar helpers de conexão Supabase (`src/lib/supabase/`) e utilitários de fuso horário `America/Maceio` / formatação `tstzrange` (`src/lib/datetime.ts`).
- [ ] Criar `supabase/migrations/001_extensions_and_types.sql`:
  - `CREATE EXTENSION IF NOT EXISTS btree_gist;`
  - `CREATE TYPE perfil_usuario AS ENUM ('professor', 'tecnico', 'monitor');`
  - `CREATE TYPE tipo_laboratorio AS ENUM ('informatica', 'hardware');`
  - `CREATE TYPE status_reserva AS ENUM ('pendente', 'confirmada', 'cancelada');`
  - `CREATE TYPE tipo_evento_log AS ENUM ('criacao', 'mudanca_status', 'reagendamento', 'cancelamento');`
- [ ] Criar `supabase/migrations/002_core_tables.sql`:
  - Tabelas `laboratorios`, `usuarios` (com `auth_user_id UUID UNIQUE`), `reservas` (com `grupo_recorrencia_id UUID`, `periodo TSTZRANGE`, `motivo_cancelamento`) e estrutura base de `log_reservas`.
  - Aplicar constraints `CHECK` de intervalo não-vazio, finito, limites `[)`, mesmo dia civil em `America/Maceio`, horário entre `07:00` e `22:15` e duração entre `45 min` e `3h`.
  - Aplicar `CONSTRAINT excl_conflito_horario EXCLUDE USING gist (laboratorio_id WITH =, periodo WITH &&) WHERE (status <> 'cancelada')`.
  - Garantir `ON DELETE RESTRICT` nas FKs de `reservas` para `laboratorios` e `usuarios`.
- [ ] Criar `supabase/migrations/003_indexes.sql` (índices B-Tree parciais para reservas ativas, índice por `grupo_recorrencia_id` e índice composto em `log_reservas (reserva_id, alterado_em DESC)`).
- [ ] Criar `docs/DICIONARIO_DADOS.md` com o DER (Mermaid) e a descrição de todas as tabelas, colunas, tipos, constraints e índices.

### Critérios de Aceite
- Migrations `001` a `003` executam sem erros em um banco PostgreSQL limpo no Supabase.
- Inserir duas reservas sobrepostas no mesmo laboratório (com `status <> 'cancelada'`) falha nativamente com `SQLSTATE 23P01`.
- Inserir duas reservas encostadas (ex.: `08:00–09:30` e `09:30–11:00`) funciona sem erro graças ao limite `[)`.
- Inserir reserva com 30 min, 4h ou às 06:30 / 22:30 falha nativamente com `SQLSTATE 23514`.
- Projeto sobe localmente com `npm run dev` e compila com `npm run build`.

---

## Issue #2 — [Parte 2] PL/pgSQL (Triggers, Auditoria Imutável, Recorrência Atômica), RLS/Auth e Seed Realista

**Labels sugeridas:** `parte-2`, `database`, `plpgsql`, `security`, `seed`  
**Branch sugerida:** `feat/parte-2-plpgsql-rls-seed`  
**Dependências:** Issue #1 (Schema Core).

### Objetivo
Implementar toda a camada procedural e de governança no PostgreSQL (triggers de integridade e auditoria append-only, função transacional de reserva recorrente, políticas RLS no Supabase) e criar a carga de dados sintética realista (`seed.sql`) com 3 contas de demonstração.

### Recursos de PostgreSQL em Destaque
- Triggers `BEFORE INSERT/UPDATE` e `AFTER INSERT/UPDATE` em PL/pgSQL
- Tabela de auditoria **append-only** (bloqueio de `UPDATE`/`DELETE` via trigger)
- Transação atômica em função PL/pgSQL com tratamento de `exclusion_violation` (`fn_criar_reserva_recorrente`)
- **Row Level Security (RLS)** integrada ao `auth.uid()` do Supabase Auth

### Escopo e Tarefas
- [ ] Criar `supabase/migrations/004_audit_and_triggers.sql`:
  - Trigger `BEFORE INSERT` em `reservas`:
    - Define `status` automático conforme perfil do `usuario_id` (`professor`/`tecnico` → `confirmada`; `monitor` → `pendente`).
    - Bloqueia reserva se o laboratório estiver com `ativo = FALSE`.
    - Bloqueia reserva com início no passado (`lower(NEW.periodo) < NOW()`, permitindo bypass controlado apenas durante seed via configuração de sessão ou flag se necessário).
  - Trigger `BEFORE UPDATE` em `laboratorios` e `reservas` atualizando `atualizado_em = NOW()`.
  - Trigger `BEFORE UPDATE` em `reservas` validando que reagendamentos respeitem laboratório `ativo = TRUE` e não permitam reativar reserva cancelada sem regra válida.
  - Trigger `AFTER INSERT OR UPDATE` em `reservas` gravando em `log_reservas` os campos: `reserva_id`, `alterado_por`, `acao` (`criacao`, `mudanca_status`, `reagendamento`, `cancelamento`), `status_anterior`, `status_novo`, `laboratorio_anterior_id`, `laboratorio_novo_id`, `periodo_anterior`, `periodo_novo` e `motivo`.
  - Trigger `BEFORE UPDATE OR DELETE` em `log_reservas` bloqueando qualquer alteração ou exclusão direta (`RAISE EXCEPTION ... USING ERRCODE = 'P0001'`), garantindo auditoria imutável.
- [ ] Criar `supabase/migrations/005_rpc_recurrence.sql`:
  - Função `fn_criar_reserva_recorrente(p_laboratorio_id, p_usuario_id, p_inicio, p_fim, p_finalidade, p_semanas)` (limitando `p_semanas` entre 2 e 12).
  - Gera um `grupo_recorrencia_id` único e insere todas as ocorrências semanais em uma única transação; se qualquer semana colidir (`23P01`), lança mensagem informando a data/horário conflitante e desfaz todas as inserções (rollback total).
  - Função auxiliar `fn_testar_imutabilidade_log()` (ou endpoint dedicado) para demonstração controlada na Parte 5.
- [ ] Criar `supabase/migrations/006_rls_policies.sql`:
  - Habilitar `ROW LEVEL SECURITY` em `laboratorios`, `usuarios`, `reservas` e `log_reservas`.
  - Definir políticas coerentes para os perfis `tecnico`, `professor` e `monitor` (leitura de agenda/labs para autenticados; gestão de labs/usuários para `tecnico`; aprovação de pendentes para `tecnico`/`professor`; cancelamento das próprias reservas ou qualquer uma se `tecnico`; leitura de logs sem permissão de escrita manual).
- [ ] Criar `supabase/seed.sql` (e script de criação das 3 contas demo no Supabase Auth):
  - Os 4 laboratórios iniciais: `D1` (30, informática), `D2` (30, informática), `D3` (30, informática), `Hardware` (20, hardware).
  - ~8 usuários realistas (incluindo as 3 contas de teste pré-configuradas para `professor`, `tecnico` e `monitor`).
  - ~40–60 reservas distribuídas entre as últimas 3 semanas e as próximas 2 semanas, contendo reservas confirmadas, pendentes de monitores, canceladas com motivo e pelo menos 2 séries recorrentes semanais (gerando histórico rico em `log_reservas`).

### Critérios de Aceite
- Inserir reserva como `monitor` grava automaticamente `status = 'pendente'`; como `professor` ou `tecnico`, grava `status = 'confirmada'`.
- Tentar reservar laboratório com `ativo = FALSE` é bloqueado pelo banco.
- Tentar `UPDATE` ou `DELETE` em `log_reservas` falha com erro de imutabilidade.
- Chamar `fn_criar_reserva_recorrente` com 1 semana livre e 1 semana ocupada não insere nenhuma das duas (rollback atômico confirmado).
- `seed.sql` popula o banco sem conflitos e gera registros coerentes em `log_reservas`.

---

## Issue #3 — [Parte 3] API REST, Tradução de `SQLSTATE`, Login Híbrido e CRUDs de Laboratórios & Usuários

**Labels sugeridas:** `parte-3`, `backend`, `frontend`, `auth`, `crud`  
**Branch sugerida:** `feat/parte-3-api-auth-cruds`  
**Dependências:** Issue #1 (Schema Core) e contratos da Issue #2 (Auth/RLS/RPC).

### Objetivo
Construir a camada de API REST do backend (Route Handlers no Next.js) com tradução limpa dos erros nativos do PostgreSQL, implementar a tela de Login Híbrido (Supabase Auth + 3 contas demo) e entregar os CRUDs completos de Laboratórios e Usuários.

### Recursos de PostgreSQL em Destaque
- Mapeamento semântico de códigos `SQLSTATE`:
  - `23P01` (`exclusion_violation`) → HTTP `409 Conflict` ("Conflito de horário detectado pela constraint EXCLUDE do PostgreSQL")
  - `23505` (`unique_violation`) → HTTP `409 Conflict` (matrícula, e-mail ou nome de lab duplicado)
  - `23514` (`check_violation`) → HTTP `400 Bad Request` (duração fora de 45min–3h ou fora da janela 07:00–22:15)
  - `23503` (`foreign_key_violation`) → HTTP `409 Conflict` (não é possível excluir registro com reservas vinculadas)
  - `P0001` (erros de triggers/funções PL/pgSQL) → HTTP `422 Unprocessable Entity`
- Consulta de laboratórios disponíveis usando operador de sobreposição `&&` em `tstzrange`.

### Escopo e Tarefas
- [ ] Criar `src/lib/pg-errors.ts` com tradutor padronizado de `SQLSTATE` retornando `{ error, pgCode, constraint, detail }` para que tanto a UI normal quanto o Raio-X do Postgres consigam exibir feedback claro.
- [ ] Implementar autenticação híbrida (`src/app/login/page.tsx` + middleware de sessão):
  - Formulário padrão de e-mail e senha (Supabase Auth).
  - 3 botões de preenchimento rápido ("Entrar como Técnico", "Entrar como Professor", "Entrar como Monitor") exibindo o resumo das permissões de cada perfil.
  - Badge no cabeçalho indicando usuário logado, perfil e botão de sair.
- [ ] Implementar APIs REST:
  - `GET / POST /api/laboratorios` e `GET / PATCH /api/laboratorios/[id]` (listar, criar, editar, alternar `ativo`).
  - `GET / POST /api/usuarios` e `GET / PATCH /api/usuarios/[id]` (listar, criar, editar, alternar `ativo`).
  - `GET / POST /api/reservas` e `PATCH /api/reservas/[id]` (criar pontual, aprovar, reagendar, cancelar com `motivo_cancelamento`).
  - `POST /api/reservas/recorrentes` (invoca `fn_criar_reserva_recorrente` no Postgres).
  - `GET /api/reservas/disponibilidade?inicio=...&fim=...` (retorna laboratórios livres e ocupados na faixa usando `&&`).
- [ ] Implementar tela de **Gestão de Laboratórios** (`src/app/laboratorios/page.tsx`):
  - Listagem em cards/tabela (D1, D2, D3, Hardware + novos) com capacidade, tipo e status (`Ativo` / `Em manutenção`).
  - Modal de cadastro e edição de laboratório + toggle rápido de manutenção (restrito a `tecnico`).
- [ ] Implementar tela de **Gestão de Usuários** (`src/app/usuarios/page.tsx`):
  - Listagem filtrável por perfil (`professor`, `tecnico`, `monitor`) e busca por nome/matrícula.
  - Modal de cadastro/edição com tratamento amigável de matrícula/e-mail duplicado (`23505`).

### Critérios de Aceite
- Login funciona tanto digitando credenciais quanto pelos 3 botões rápidos de perfil demo.
- Todos os endpoints retornam status HTTP corretos e `pgCode` quando o PostgreSQL bloqueia uma operação.
- É possível cadastrar um novo laboratório, editar capacidade e marcar um laboratório como inativo.
- Não é possível cadastrar matrícula ou e-mail duplicado, exibindo mensagem clara oriunda do `23505`.

---

## Issue #4 — [Parte 4] Agenda Visual, Fluxo Completo de Reservas (Pontual/Recorrente) e Tela de Auditoria

**Labels sugeridas:** `parte-4`, `frontend`, `reservas`, `auditoria`  
**Branch sugerida:** `feat/parte-4-agenda-auditoria`  
**Dependências:** Issues #1 e #3 (APIs de reservas e disponibilidade).

### Objetivo
Desenvolver a experiência principal do sistema para os usuários finais: a agenda visual dos laboratórios, o fluxo de agendamento pontual e semanal recorrente, a fila de aprovação/reagendamento/cancelamento e a visualização completa do log de auditoria (`log_reservas`).

### Recursos de PostgreSQL em Destaque
- Leitura da `vw_agenda_reservas` com exibição de intervalos `tstzrange` no fuso `America/Maceio`
- Verificação instantânea de conflito de horário (`23P01`) e feedback de rollback atômico em reservas recorrentes
- Leitura estruturada da tabela `log_reservas` (timeline por reserva + auditoria global com filtros)

### Escopo e Tarefas
- [ ] Implementar página **Agenda Visual** (`src/app/agenda/page.tsx` + `src/components/agenda/`):
  - Visualização por dia e por semana com colunas/faixas de `07:00` às `22:15` filtrável por laboratório (`Todos`, `D1`, `D2`, `D3`, `Hardware`, novos).
  - Diferenciação visual clara entre `confirmada`, `pendente` e `cancelada` (opção de ocultar/exibir canceladas), além de indicador visual quando a reserva pertence a uma série recorrente (`grupo_recorrencia_id`).
  - Bloco de **"Consultar Disponibilidade Rápida"**: usuário escolhe data + início + fim e o sistema destaca quais laboratórios estão livres (consumindo `/api/reservas/disponibilidade`).
- [ ] Implementar **Modal de Nova Reserva (Pontual e Recorrente)**:
  - Alternância entre "Reserva Única" e "Recorrente Semanal" (seleção de 2 a 12 semanas com prévia das datas geradas).
  - Validação auxiliar no cliente (07:00–22:15, 45min–3h), mantendo sempre a validação definitiva no PostgreSQL e exibindo alerta detalhado quando retornar `409 / 23P01` (incluindo qual semana colidiu na recorrência).
- [ ] Implementar página **Minhas Reservas / Gestão de Reservas** (`src/app/reservas/page.tsx`):
  - Filtros por laboratório, status, período e usuário.
  - Aba/destaque de **"Pendências de Aprovação"** (reservas criadas por monitores) com botão **"Aprovar"** visível para `tecnico` e `professor`.
  - Ações de **Reagendar** (novo laboratório/data/hora) e **Cancelar** (modal exigindo `motivo_cancelamento`).
  - Botão **"Ver Histórico"** abrindo drawer com a timeline de auditoria daquela reserva específica.
- [ ] Implementar API e página de **Auditoria Global** (`src/app/api/auditoria/route.ts` + `src/app/auditoria/page.tsx`):
  - Listagem paginada de `log_reservas` mostrando data/hora, ação (`criacao`, `mudanca_status`, `reagendamento`, `cancelamento`), transição de status, alteração de período (antes → depois), responsável e motivo.
  - Filtros por laboratório, tipo de evento e intervalo de datas.

### Critérios de Aceite
- Criar reserva como `monitor` aparece imediatamente como `pendente` na agenda e na fila de aprovação; aprovar como `professor`/`tecnico` muda para `confirmada` e gera novo registro em `log_reservas`.
- Tentar criar reserva conflitante exibe alerta claro informando o bloqueio pelo PostgreSQL (`23P01`).
- Criar reserva recorrente sem conflitos insere todas as semanas; com conflito em uma semana intermediária, nenhuma é salva e a mensagem aponta exatamente a data do conflito.
- Reagendamento e cancelamento com motivo aparecem imediatamente na timeline de auditoria.

---

## Issue #5 — [Parte 5] Views Analíticas SQL, Dashboard de Ocupação, Aba "Raio-X do PostgreSQL", Deploy na Vercel e Documentação Final

**Labels sugeridas:** `parte-5`, `analytics`, `views`, `deploy`, `docs`  
**Branch sugerida:** `feat/parte-5-analytics-raiox-deploy`  
**Dependências:** Issue #1 (para iniciar as views SQL); integração final e deploy após Issues #2, #3 e #4.

### Objetivo
Construir a camada analítica nativa no PostgreSQL (`VIEWs`), o Dashboard de indicadores, a aba didática **"Raio-X do PostgreSQL"** para demonstração ao vivo na disciplina, finalizar o deploy em produção na Vercel e consolidar o `README.md`.

### Recursos de PostgreSQL em Destaque
- `VIEWs` analíticas avançadas utilizando **CTEs**, `generate_series`, `EXTRACT(DOW / HOUR)`, agregação condicional `FILTER (WHERE ...)` e **Window Functions** (`RANK() OVER`, `SUM() OVER`)
- Demonstração ao vivo de `SQLSTATE 23P01` (`EXCLUDE`), atomicidade transacional e imutabilidade (`append-only`) de `log_reservas`

### Escopo e Tarefas
- [ ] Criar `supabase/migrations/007_analytical_views.sql` com as 4 views documentadas:
  - `vw_agenda_reservas`: join legível de reservas + laboratórios + usuários com `inicio`, `fim` e `duracao_minutos` (em `America/Maceio`).
  - `vw_ocupacao_laboratorios`: total de reservas ativas, total de horas reservadas, taxa de cancelamento e **taxa percentual de ocupação** por laboratório (considerando a janela diária útil de `15,25h` das 07:00 às 22:15).
  - `vw_horarios_pico`: matriz completa (dia da semana × faixa horária de 07h às 22h) gerada com `generate_series` para não deixar células vazias no mapa de calor.
  - `vw_metricas_usuarios_perfis`: volume de reservas, horas alocadas, taxa de cancelamento e `RANK() OVER (ORDER BY horas_alocadas DESC)` por perfil e por usuário.
- [ ] Implementar APIs `src/app/api/analytics/route.ts` (consultando diretamente as views) e `src/app/api/postgres-xray/route.ts` (endpoints controlados para os simuladores didáticos).
- [ ] Implementar página **Dashboard Analítico** (`src/app/dashboard/page.tsx`):
  - Cards de KPIs (taxa média de ocupação, total de reservas ativas, pendências, taxa de cancelamento).
  - Gráfico de barras de ocupação (%) por laboratório.
  - **Mapa de calor (Heatmap)** de horários de pico (dia da semana × hora).
  - Gráfico/tabela de ranking por perfil (`professor`, `tecnico`, `monitor`) e top usuários.
- [ ] Implementar página **Raio-X do PostgreSQL** (`src/app/raio-x-postgres/page.tsx`):
  - Visualizador interativo (abas com syntax highlight) mostrando o SQL real da constraint `EXCLUDE`, triggers de auditoria/append-only, função de recorrência e views analíticas.
  - **Simulador 1 — Forçar Conflito de Horário (`23P01`):** tenta gravar uma reserva exatamente no mesmo laboratório/horário de uma reserva ativa e exibe o retorno real do PostgreSQL (`SQLSTATE 23P01`, constraint `excl_conflito_horario`).
  - **Simulador 2 — Testar Imutabilidade do Log:** tenta executar `UPDATE`/`DELETE` em um registro de `log_reservas` e exibe a exceção disparada pelo trigger append-only.
  - **Monitor de Logs ao Vivo:** exibe os últimos 15 eventos gravados automaticamente pelos triggers em `log_reservas` com botão de atualização imediata.
- [ ] Configurar e publicar o projeto na **Vercel** conectado ao Supabase de produção (variáveis de ambiente configuradas + validação de todas as rotas em produção).
- [ ] Atualizar `README.md` na raiz com: resumo do projeto, integrantes, arquitetura, lista completa dos recursos de PostgreSQL demonstrados, link de produção na Vercel e guia passo a passo para rodar localmente.

### Critérios de Aceite
- As 4 views executam sem erros e alimentam todos os gráficos do `/dashboard` sem cálculo pesado no frontend.
- Os dois simuladores da aba `/raio-x-postgres` executam consultas reais contra o PostgreSQL do Supabase e exibem os erros reais retornados pelo SGBD (sem simulação fake em memória).
- Aplicação está acessível publicamente na URL da Vercel com login híbrido, agenda, auditoria, dashboard e Raio-X funcionando ponta a ponta.
- `README.md` permite que qualquer colega ou professor entenda e reproduza o projeto facilmente.
