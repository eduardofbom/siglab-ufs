# Plano de Implementação — SIGLab-UFS (Dividido em 5 Partes)

**Versão:** 1.0 (Sujeito a refinamento após Sessão 2 de Perguntas)  
**Arquitetura Alvo:** Supabase (PostgreSQL 15+ & Auth) + Next.js App Router (Frontend + Backend/API Routes na Vercel)

---

## 1. Visão Arquitetural Proposta

Para manter o projeto enxuto, deploy único e sem atrito para um grupo de 5 pessoas (1 projeto na Vercel + 1 projeto no Supabase):

- **Banco de Dados:** **PostgreSQL no Supabase** gerenciado via migrations SQL numeradas em `supabase/migrations/` + `supabase/seed.sql`.
- **Backend + Frontend unificados:** **Next.js (App Router) + TypeScript + Tailwind CSS** hospedado na **Vercel**.
  - **Backend (Route Handlers em `src/app/api/**`):** comunica-se com o PostgreSQL (via cliente Supabase / driver `pg` — a definir na Sessão 2), traduz `SQLSTATE` (`23P01`, `23505`, `23514`, `P0001`) em HTTP semântico e expõe endpoints REST limpos.
  - **Frontend (`src/app/**` e `src/components/**`):** páginas modulares por domínio (Agenda, Reservas, Laboratórios, Usuários, Auditoria, Dashboard, Raio-X do Postgres), minimizando conflitos de merge entre os 5 integrantes.
- **Gráficos (Dashboard):** Biblioteca leve de gráficos React (ex.: Recharts) alimentada diretamente pelas `VIEWs` do PostgreSQL.

### Estrutura de Diretórios Planejada

```text
siglab-ufs/
├── docs/
│   ├── REQUISITOS.md
│   ├── PLANO_IMPLEMENTACAO.md
│   ├── ISSUES_DIVISAO_GRUPO.md
│   └── DICIONARIO_DADOS.md          # Parte 1
├── supabase/
│   ├── migrations/
│   │   ├── 001_extensions_and_types.sql   # Parte 1
│   │   ├── 002_core_tables.sql            # Parte 1
│   │   ├── 003_indexes.sql                # Parte 1
│   │   ├── 004_audit_and_triggers.sql     # Parte 2
│   │   ├── 005_rpc_recurrence.sql         # Parte 2
│   │   ├── 006_rls_policies.sql           # Parte 2
│   │   └── 007_analytical_views.sql       # Parte 5
│   └── seed.sql                           # Parte 2
├── src/
│   ├── lib/
│   │   ├── supabase/                      # Parte 1 / Parte 2
│   │   ├── pg-errors.ts                   # Parte 3 (tradutor de SQLSTATE)
│   │   └── datetime.ts                    # Parte 1 (helpers America/Maceio + tstzrange)
│   ├── app/
│   │   ├── login/                         # Parte 3 (Login híbrido + 3 perfis demo)
│   │   ├── laboratorios/                  # Parte 3 (CRUD completo de labs)
│   │   ├── usuarios/                      # Parte 3 (CRUD completo de usuários)
│   │   ├── agenda/                        # Parte 4 (Grade visual + disponibilidade)
│   │   ├── reservas/                      # Parte 4 (Lista, aprovação, reagendamento, cancelamento)
│   │   ├── auditoria/                     # Parte 4 (Log global e timeline)
│   │   ├── dashboard/                     # Parte 5 (KPIs + gráficos das Views)
│   │   ├── raio-x-postgres/               # Parte 5 (SQL ao vivo + simuladores 23P01/append-only)
│   │   └── api/
│   │       ├── auth/                      # Parte 2 / Parte 3
│   │       ├── laboratorios/              # Parte 3
│   │       ├── usuarios/                  # Parte 3
│   │       ├── reservas/                  # Parte 3 (pontual, recorrente, disponibilidade)
│   │       ├── auditoria/                 # Parte 4
│   │       ├── analytics/                 # Parte 5
│   │       └── postgres-xray/             # Parte 5 (simuladores controlados)
│   └── components/
│       ├── layout/                        # Parte 1 (shell/navegação base)
│       ├── laboratorios/                  # Parte 3
│       ├── usuarios/                      # Parte 3
│       ├── agenda/                        # Parte 4
│       ├── auditoria/                     # Parte 4
│       └── analytics/                     # Parte 5
└── README.md                              # Parte 5 (documentação final consolidada)
```

---

## 2. Divisão em 5 Partes Equilibradas (1 por Integrante)

Cada parte possui **responsabilidade clara**, **arquivos isolados** (baixo risco de conflito de Git) e **entrega técnica verificável de PostgreSQL** para que todos os 5 membros possam apresentar com propriedade na disciplina.

| Parte | Issue / Módulo | Foco Principal | Destaques de PostgreSQL | Dependência |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Fundação SQL, Schema Core & Bootstrap** | Setup do projeto Next.js + Supabase, DDL das 4 tabelas, constraints de domínio/tempo, índices e Dicionário de Dados. | `btree_gist`, `TSTZRANGE` `[)`, `EXCLUDE USING gist`, `ENUM`, `CHECK` (07:00–22:15, 45min–3h), `IDENTITY`, índices GiST/B-Tree parciais. | Nenhuma (inicia primeiro) |
| **2** | **PL/pgSQL, Auditoria Imutável, Recorrência, RLS & Seed** | Triggers, função atômica de recorrência, Auth/RLS por perfil e carga realista de dados no Supabase. | Triggers `BEFORE`/`AFTER`, log **append-only**, auto-status por perfil, `fn_criar_reserva_recorrente` (atomicidade/rollback), RLS + Auth + `seed.sql` (~50 reservas). | Depende da Parte 1 |
| **3** | **API REST, Tratamento de `SQLSTATE`, Auth Híbrida & CRUDs Base** | Endpoints REST + tradutor de erros do Postgres + telas de Login Híbrido, Laboratórios e Usuários. | Tradução de `SQLSTATE` (`23P01`, `23505`, `23514`, `P0001`), consulta de disponibilidade via operador `&&`, chamada RPC transacional de recorrência. | Depende da Parte 1 (e contratos da Parte 2) |
| **4** | **Agenda Visual, Ciclo de Vida de Reservas & Auditoria** | Experiência principal de agendamento (grade semanal/diária, reserva pontual/recorrente, aprovação, cancelamento) e tela de logs. | Consumo da `vw_agenda_reservas`, formatação de `tstzrange` em UTC-3, verificação de disponibilidade ao vivo e timeline de `log_reservas`. | Depende das Partes 1 e 3 |
| **5** | **Views Analíticas, Dashboard, Raio-X do Postgres & Deploy Vercel** | Views analíticas avançadas, gráficos de ocupação/pico, aba didática "Raio-X do PostgreSQL", deploy final na Vercel e `README.md`. | `VIEWs` com CTEs, `generate_series`, `FILTER (WHERE ...)`, Window Functions (`RANK() OVER`), simulador ao vivo de `23P01` e de imutabilidade do log. | Depende da Parte 1 (views podem iniciar em paralelo; integração final após Partes 2–4) |

---

## 3. Fluxo de Execução Paralela (Grafo de Dependências)

```mermaid
flowchart LR
    P1["Parte 1: DDL Core, EXCLUDE, Índices & Bootstrap"] --> P2["Parte 2: Triggers, Recorrência, RLS & Seed"]
    P1 --> P3["Parte 3: API REST, SQLSTATE, Auth & CRUD Labs/Usuários"]
    P1 --> P5A["Parte 5 (SQL): Views Analíticas"]
    P2 --> P4["Parte 4: Agenda Visual, Reservas & Tela de Auditoria"]
    P3 --> P4
    P2 --> P5B["Parte 5 (UI/Deploy): Dashboard, Raio-X & Vercel"]
    P4 --> P5B
    P5A --> P5B
```

### Estratégia de Git para o Grupo (5 integrantes)
1. A **Parte 1** sobe o esqueleto do projeto e as migrations `001`–`003` na `main` primeiro (ou em um PR inicial revisado por todos).
2. Cada integrante trabalha em sua própria branch:
   - `feat/parte-1-schema-core`
   - `feat/parte-2-plpgsql-rls-seed`
   - `feat/parte-3-api-auth-cruds`
   - `feat/parte-4-agenda-auditoria`
   - `feat/parte-5-analytics-raiox-deploy`
3. Cada branch abre um Pull Request vinculado à respectiva Issue (`Closes #1`, `Closes #2`, ...), com checklist validado antes do merge na `main`.

---

## 4. Detalhamento Técnico das Regras de Banco (Resumo)

### Constraints de Tempo na Tabela `reservas`
- Intervalo padrão `[)` (início inclusivo, fim exclusivo) para permitir aulas consecutivas sem colisão (ex.: `08:00–09:40` e `09:40–11:20`).
- Duração: `upper(periodo) - lower(periodo) BETWEEN INTERVAL '45 minutes' AND INTERVAL '3 hours'`.
- Janela diária (fuso `America/Maceio`):
  - Início e fim no mesmo dia civil.
  - Hora de início `>= 07:00` e hora de fim `<= 22:15`.
- Conflito de horário (bloqueio físico no SGBD):
  ```sql
  CONSTRAINT excl_conflito_horario
      EXCLUDE USING gist (
          laboratorio_id WITH =,
          periodo WITH &&
      )
      WHERE (status <> 'cancelada')
  ```

### Transação Atômica de Recorrência (`fn_criar_reserva_recorrente`)
- Recebe `laboratorio_id`, `usuario_id`, `inicio_primeira`, `fim_primeira`, `finalidade`, `semanas` (ex.: 2 a 12).
- Gera um único `grupo_recorrencia_id = gen_random_uuid()`.
- Insere cada semana (`+ (i * INTERVAL '7 days')`).
- Se a semana `k` colidir com outra reserva, captura `exclusion_violation` (`23P01`) e lança exceção detalhando qual data/horário colidiu, disparando **rollback completo** de todas as semanas anteriores daquela tentativa.

### Proteção Append-Only em `log_reservas`
- Trigger `BEFORE UPDATE OR DELETE ON log_reservas` que executa `RAISE EXCEPTION 'log_reservas e imutavel (append-only)...' USING ERRCODE = 'P0001'`.
- Pode ser testado ao vivo na aba **Raio-X do PostgreSQL** (Parte 5) para demonstrar integridade de auditoria em sala.

---

## 5. Próximos Passos do Workflow

1. **Sessão 2 (10 perguntas agora):** Validar escolhas técnicas do plano (stack/ORM vs SQL direto, dias da semana da janela, limite de semanas na recorrência, quem vai tocar qual parte, fluxo de desenvolvimento/deploy).
2. **Ajuste final do plano e das 5 Issues** com base nas respostas.
3. **Execução do banco no Supabase + implementação e deploy do MVP na Vercel.**
4. **Sessão 3 (10 perguntas de identidade visual)** após o MVP no ar.
