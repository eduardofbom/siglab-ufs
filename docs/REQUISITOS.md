# Documento de Requisitos — SIGLab-UFS

**Sistema Integrado de Gestão de Laboratórios da UFS**  
**Disciplina:** Engenharia de Dados — Sistemas de Informação (Universidade Federal de Sergipe)  
**Versão:** 1.0 (Requisitos Fechados após Sessão 1 de Alinhamento)

---

## 1. Visão Geral e Propósito

O **SIGLab-UFS** é um sistema web enxuto para gerenciamento de agendamentos dos laboratórios acadêmicos da UFS (iniciando com **D1, D2, D3 e Hardware**, com suporte a novos cadastros), utilizado por **professores, técnicos e monitores**.

Seu objetivo central na disciplina de **Engenharia de Dados** é demonstrar domínio prático e aprofundado de **PostgreSQL**, concentrando integridade temporal, atomicidade transacional, auditoria imutável, segurança em nível de linha (RLS) e analytics SQL diretamente no banco de dados.

---

## 2. Decisões Fechadas de Requisitos

| Tema | Decisão Acordada |
| :--- | :--- |
| **Autenticação** | **Híbrida:** Supabase Auth real (e-mail/senha vinculado à tabela `usuarios` e RLS) + 3 contas de teste pré-criadas (`professor`, `tecnico`, `monitor`) com botões de preenchimento rápido na tela de login para agilizar demonstrações. |
| **Fluxo de Aprovação** | `professor` e `tecnico` criam reservas já com status `confirmada`; `monitor` cria como `pendente` (aguardando aprovação de um `tecnico` ou `professor`). |
| **Gestão de Laboratórios** | **CRUD completo:** inicia com D1, D2, D3 e Hardware via seed, permitindo cadastrar, editar (nome, tipo, capacidade, status `ativo`/manutenção) e inativar laboratórios. |
| **Janela e Duração** | Janela de funcionamento das **07:00 às 22:15**, de **segunda a sábado** (bloqueando domingo via `CHECK`, fuso `America/Maceio` / UTC-3), duração **mínima de 45 minutos** e **máxima de 3 horas**, bloqueando novas reservas no passado. |
| **Recorrência** | Suporte a **reservas pontuais e recorrentes semanais** (de **2 a 16 semanas** consecutivas — semestre letivo completo), criadas em **transação atômica única** validada pela constraint `EXCLUDE` (tudo ou nada), com cancelamento individual ou da série futura. |
| **Alteração e Cancelamento** | Dono da reserva ou `tecnico` podem reagendar/cancelar apenas **reservas futuras**; cancelamento exige **motivo obrigatório** validado no banco. |
| **Auditoria (`log_reservas`)** | **Completa e imutável (append-only):** registra criação, mudança de status, reagendamento (período/lab anterior e novo), autor da ação e motivo de cancelamento; trigger bloqueia `UPDATE` e `DELETE` nos logs. |
| **Módulo Analítico** | **Pacote completo via `VIEWs` PostgreSQL:** taxa de ocupação (%) por lab, mapa de calor de horários de pico (dia × hora), ranking por perfil/usuário e taxa de cancelamento. |
| **Demonstração Didática** | **Aba "Raio-X do PostgreSQL":** exibe SQL das views/constraints/triggers, monitor de logs em tempo real e simuladores ao vivo (conflito `23P01`, rollback de recorrência e bloqueio de alteração no log). |
| **Dados Iniciais (Seed)** | **Massa sintética realista:** 4 laboratórios, ~8 usuários (professores, técnicos, monitores) e ~40–60 reservas distribuídas entre semanas passadas e futuras, incluindo recorrências, pendências e cancelamentos. |
| **Documentação no Repo** | `README.md` completo, DER (Mermaid), Dicionário de Dados e scripts SQL comentados explicando cada recurso do PostgreSQL aplicado. |

---

## 3. Modelo de Dados Consolidado (4 Tabelas + Views)

```mermaid
erDiagram
    LABORATORIOS ||--o{ RESERVAS : "recebe"
    USUARIOS ||--o{ RESERVAS : "solicita"
    RESERVAS ||--o{ LOG_RESERVAS : "gera_auditoria"
    USUARIOS ||--o{ LOG_RESERVAS : "altera"

    LABORATORIOS {
        int id PK
        varchar nome UK
        int capacidade
        tipo_laboratorio tipo
        boolean ativo
        timestamptz criado_em
        timestamptz atualizado_em
    }

    USUARIOS {
        int id PK
        uuid auth_user_id UK
        varchar nome
        varchar matricula UK
        varchar email UK
        perfil_usuario perfil
        boolean ativo
        timestamptz criado_em
    }

    RESERVAS {
        int id PK
        int laboratorio_id FK
        int usuario_id FK
        uuid grupo_recorrencia_id
        tstzrange periodo
        varchar finalidade
        status_reserva status
        text motivo_cancelamento
        timestamptz criado_em
        timestamptz atualizado_em
    }

    LOG_RESERVAS {
        bigint id PK
        int reserva_id FK
        int alterado_por FK
        tipo_evento_log acao
        status_reserva status_anterior
        status_reserva status_novo
        int laboratorio_anterior_id
        int laboratorio_novo_id
        tstzrange periodo_anterior
        tstzrange periodo_novo
        text motivo
        timestamptz alterado_em
    }
```

> **Nota sobre `grupo_recorrencia_id`:** Manter uma coluna `UUID` anulável na própria tabela `reservas` permite agrupar ocorrências de uma reserva recorrente semanal **sem precisar criar uma 5ª tabela**, preservando o núcleo enxuto de 4 tabelas.

---

## 4. Requisitos Funcionais (RF)

### 4.1 Autenticação e Perfis
- **RF-01 — Login híbrido:** Autenticação via Supabase Auth (e-mail/senha) associada ao registro em `usuarios` (`auth_user_id`), acompanhada de botões de preenchimento rápido para 3 contas de demonstração (`professor`, `tecnico`, `monitor`).
- **RF-02 — Controle de permissões por perfil:**
  - `tecnico`: gerencia laboratórios, usuários, aprova/cancela qualquer reserva, acessa auditoria e dashboard.
  - `professor`: cria reservas auto-confirmadas, aprova reservas pendentes de monitores, gerencia suas próprias reservas, acessa dashboard e auditoria.
  - `monitor`: cria reservas com status `pendente`, cancela suas próprias reservas, consulta agenda, disponibilidade e dashboard.

### 4.2 Gestão de Laboratórios
- **RF-03 — CRUD completo de laboratórios:** Listar, criar, editar (nome, tipo, capacidade) e ativar/inativar laboratórios (D1, D2, D3, Hardware + novos).
- **RF-04 — Bloqueio por inatividade:** Laboratórios marcados como `ativo = FALSE` não aceitam novas reservas nem reagendamentos (validado por trigger no banco).

### 4.3 Gestão de Usuários
- **RF-05 — CRUD de usuários:** Listar, cadastrar, editar e ativar/inativar usuários com validação de unicidade de `matricula` e `email`.

### 4.4 Gestão de Reservas (Pontuais e Recorrentes)
- **RF-06 — Criar reserva pontual:** Agendar laboratório respeitando janela `07:00–22:15`, duração entre `45 min` e `3h`, início no futuro e sem conflito de horário.
- **RF-07 — Criar reserva recorrente semanal:** Agendar múltiplas semanas consecutivas (mesmo dia da semana e faixa horária, ex.: 2 a 12 semanas) em uma **única transação atômica** via função PL/pgSQL (`fn_criar_reserva_recorrente`). Se qualquer ocorrência conflitar, a transação sofre rollback integral informando a data conflitante.
- **RF-08 — Bloqueio nativo de conflito:** A constraint `EXCLUDE USING gist` garante ausência de sobreposição para reservas com `status <> 'cancelada'`. O backend traduz o `SQLSTATE 23P01` em HTTP `409 Conflict`.
- **RF-09 — Visualização de agenda e disponibilidade:** Grade semanal/diária por laboratório + lista filtrável + buscador rápido de laboratórios livres em uma data/faixa horária (via operador `&&`).
- **RF-10 — Ciclo de vida da reserva:** Aprovar (`pendente` → `confirmada`), reagendar (alterar período/lab respeitando `EXCLUDE`) e cancelar (com registro de `motivo_cancelamento`).

### 4.5 Auditoria, Analytics e Raio-X do PostgreSQL
- **RF-11 — Linha do tempo e log de auditoria:** Exibir histórico individual por reserva e tela global de logs com filtros (laboratório, ação, período, autor).
- **RF-12 — Dashboard analítico:** Exibir KPIs e gráficos alimentados exclusivamente pelas views SQL (`vw_ocupacao_laboratorios`, `vw_horarios_pico`, `vw_metricas_usuarios_perfis`).
- **RF-13 — Aba "Raio-X do PostgreSQL":** Painel interativo para demonstração em sala contendo:
  - Visualizador das definições SQL reais (constraints, triggers, funções e views).
  - Simulador de Conflito (`23P01`) que tenta inserir uma reserva sobreposta e exibe a resposta real do PostgreSQL.
  - Simulador de Imutabilidade do Log que tenta executar um `UPDATE`/`DELETE` em `log_reservas` e mostra o bloqueio do trigger.
  - Feed ao vivo das entradas mais recentes da tabela `log_reservas`.

---

## 5. Requisitos de Banco de Dados / Engenharia de Dados (RBD)

- **RBD-01:** Extensão `btree_gist` + tipo `TSTZRANGE` padronizado como `[)` + constraint `EXCLUDE USING gist (laboratorio_id WITH =, periodo WITH &&) WHERE (status <> 'cancelada')`.
- **RBD-02:** `ENUM`s (`perfil_usuario`, `tipo_laboratorio`, `status_reserva`, `tipo_evento_log`) e constraints `CHECK` garantindo:
  - Intervalo não-vazio e finito (`NOT isempty(periodo) AND NOT lower_inf(periodo) AND NOT upper_inf(periodo)`).
  - Limites `[)` (`lower_inc(periodo) AND NOT upper_inc(periodo)`).
  - Mesmo dia civil e janela de funcionamento `07:00` às `22:15` no fuso `America/Maceio`.
  - Duração entre `45 minutes` e `3 hours`.
- **RBD-03:** Triggers PL/pgSQL para:
  - Definição automática de `status` inicial conforme perfil do usuário (`professor`/`tecnico` → `confirmada`, `monitor` → `pendente`).
  - Bloqueio de reserva em laboratório inativo ou no passado (em `INSERT`).
  - Atualização automática de `atualizado_em`.
  - Auditoria automática completa em `log_reservas`.
  - Proteção **append-only** impedindo `UPDATE` ou `DELETE` em `log_reservas`.
- **RBD-04:** Função PL/pgSQL `fn_criar_reserva_recorrente` garantindo inserção atômica de reservas semanais agrupadas por `grupo_recorrencia_id`.
- **RBD-05:** Políticas de Row Level Security (RLS) no Supabase coerentes com os 3 perfis.
- **RBD-06:** 4 views analíticas/operacionais (`vw_agenda_reservas`, `vw_ocupacao_laboratorios`, `vw_horarios_pico`, `vw_metricas_usuarios_perfis`) utilizando CTEs, `generate_series`, `FILTER (WHERE ...)` e window functions (`RANK()`, `SUM() OVER`).
- **RBD-07:** Migrations SQL versionadas + `seed.sql` realista + documentação completa (DER + Dicionário de Dados).

---

## 6. Requisitos Não-Funcionais (RNF)

- **RNF-01:** Banco PostgreSQL hospedado no **Supabase**; backend (API Routes) e frontend hospedados na **Vercel**.
- **RNF-02:** Todas as datas armazenadas em UTC (`TIMESTAMPTZ` / `TSTZRANGE`) e tratadas consistentemente no fuso `America/Maceio` (UTC-3, Sergipe).
- **RNF-03:** Tratamento padronizado de códigos `SQLSTATE` do PostgreSQL na API (`23P01`, `23505`, `23514`, `23503`, `P0001`).
- **RNF-04:** Divisão modular do código e das migrations em **5 partes independentes** para execução colaborativa por 5 integrantes via Issues e Pull Requests no GitHub.
