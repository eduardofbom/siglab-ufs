# SIGLab-UFS — Sistema Integrado de Gestão de Laboratórios da UFS

Projeto da disciplina **Engenharia de Dados** — Curso de Sistemas de Informação (**Universidade Federal de Sergipe — UFS**).

Sistema web completo (**PostgreSQL no Supabase + API REST Express/TypeScript + SPA React/Vite/Tailwind**) para agendamento dos laboratórios acadêmicos (**D1, D2, D3, Hardware** e novos cadastros) por **professores, técnicos e monitores**, com foco em demonstrar domínio prático e avançado de **PostgreSQL**.

---

## Recursos de PostgreSQL Demonstrados

- **Bloqueio nativo anti-conflito (`SQLSTATE 23P01`):** extensão `btree_gist` + `TSTZRANGE` padronizado `[)` + constraint `EXCLUDE USING gist (laboratorio_id WITH =, periodo WITH &&) WHERE (status <> 'cancelada')`.
- **Integridade de domínio e janela temporal (`SQLSTATE 23514`):** `ENUM`s + `CHECK`s garantindo janela oficial da UFS (**segunda a sábado, 07:00–22:15** em `America/Maceio`), duração entre **45 min e 3h** e **motivo obrigatório** em cancelamentos.
- **Triggers PL/pgSQL e Auditoria Imutável:** auto-status por perfil (`professor`/`tecnico` → `confirmada`; `monitor` → `pendente`), bloqueio de laboratório inativo/passado, log completo em `log_reservas` com autor propagado via `set_config('app.current_user_id', ..., true)` e proteção **append-only** contra `UPDATE`/`DELETE`.
- **Atomicidade transacional em recorrência:** função `fn_criar_reserva_recorrente` (2 a 16 semanas consecutivas) com rollback integral se qualquer semana conflitar + `fn_cancelar_serie_reservas`.
- **Busca de disponibilidade temporal:** `fn_verificar_disponibilidade` usando operador de sobreposição `&&` em `TSTZRANGE`.
- **Segurança no SGBD:** políticas de **Row Level Security (RLS)** integradas ao Supabase Auth + RBAC no backend Express.
- **Camada analítica SQL:** 4 `VIEWs` (`vw_agenda_reservas`, `vw_ocupacao_laboratorios`, `vw_horarios_pico`, `vw_metricas_usuarios_perfis`) com CTEs, `generate_series`, `FILTER (WHERE ...)` e Window Functions (`RANK() OVER`, `SUM() OVER`).
- **Aba "Raio-X do PostgreSQL":** 3 simuladores ao vivo executados em transações isoladas com `SAVEPOINT`/`ROLLBACK` (`23P01` conflito `EXCLUDE`, rollback atômico de recorrência 3/4 e bloqueio `P0001` em `log_reservas`), catálogo SQL extraído de `pg_constraint`/`pg_trigger`/`pg_proc`/`pg_views` e monitor ao vivo de auditoria.

---

## Estrutura do Monorepo

| Pasta | Camada | Tecnologias | Guia |
| :--- | :--- | :--- | :--- |
| `database/` | Banco PostgreSQL no Supabase (`001`–`007`, seed, testes) | PostgreSQL 15+, PL/pgSQL, RLS | [database/README.md](database/README.md) |
| `backend/` | API REST em camadas (`routes → controllers → services → repositories`) | Node.js, Express, TypeScript, `pg`, Zod, Supabase Auth, Vitest | [backend/README.md](backend/README.md) |
| `frontend/` | SPA completa com tema Light/Dark, Agenda Visual, Dashboard e Raio-X | React 19, Vite 6, TypeScript, Tailwind CSS v4, Recharts, Lucide | [frontend/README.md](frontend/README.md) |
| `docs/` | Requisitos, Contrato REST v1.1, OpenAPI 3.0, DER/Dicionário e Sprint `2026-W49` | Markdown, OpenAPI, Mermaid | Veja links abaixo |

---

## Como Executar Localmente

### 1. Backend (`http://localhost:3001`)
```bash
cd backend
cp .env.example .env
# Preencha DATABASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY
npm install
npm run dev
```

Comandos de verificação do backend:
```bash
cd backend
npm run typecheck
npm run build
npm test              # unitários + integração contra Supabase real
```

### 2. Frontend (`http://localhost:5173`)
```bash
cd frontend
cp .env.example .env
# Para conectar à API local, defina VITE_USE_MOCKS=false e VITE_API_URL=http://localhost:3001/api
npm install
npm run dev
```

Comandos de verificação do frontend:
```bash
cd frontend
npm run typecheck
npm run build
```

### Contas de Demonstração (Login Híbrido — 1 clique em `/login`)
- **Técnico (Admin):** `tecnico@siglab.ufs.br` *(entra em `/dashboard`, acesso total)*
- **Professor:** `professor@siglab.ufs.br` *(entra em `/agenda`, reservas auto-confirmadas, aprova monitores)*
- **Monitor:** `monitor@siglab.ufs.br` *(entra em `/agenda`, reservas entram como `pendente`)*

---

## Documentação de Referência

- [Requisitos v1.0](docs/REQUISITOS.md)
- [Plano de Implementação v2.1](docs/PLANO_IMPLEMENTACAO.md)
- [Contrato Formal da API REST v1.1](docs/CONTRATO_API.md) e [OpenAPI 3.0](docs/openapi.yaml)
- [Dicionário de Dados & DER](docs/DICIONARIO_DADOS.md)
- [Sprint Planning & Alinhamentos (`2026-W49`)](docs/sprints/2026-W49/planning.md)
