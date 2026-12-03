# SIGLab-UFS — Sistema Integrado de Gestão de Laboratórios da UFS

Projeto da disciplina **Engenharia de Dados** — Curso de Sistemas de Informação (**Universidade Federal de Sergipe — UFS**).

Sistema CRUD + Analítico enxuto para agendamento dos laboratórios acadêmicos (**D1, D2, D3, Hardware** e novos cadastros) por **professores, técnicos e monitores**, com foco em demonstrar domínio prático e avançado de **PostgreSQL**.

---

## Recursos de PostgreSQL Demonstrados

- **Bloqueio nativo anti-conflito (`SQLSTATE 23P01`):** extensão `btree_gist` + `TSTZRANGE` padronizado `[)` + constraint `EXCLUDE USING gist (laboratorio_id WITH =, periodo WITH &&) WHERE (status <> 'cancelada')`.
- **Integridade de domínio e janela temporal (`SQLSTATE 23514`):** `ENUM`s + `CHECK`s garantindo janela oficial da UFS (**segunda a sábado, 07:00–22:15** em `America/Maceio`), duração entre **45 min e 3h** e **motivo obrigatório** em cancelamentos.
- **Triggers PL/pgSQL e Auditoria Imutável:** auto-status por perfil (`professor`/`tecnico` → `confirmada`; `monitor` → `pendente`), bloqueio de laboratório inativo/passado, log completo em `log_reservas` e proteção **append-only** contra `UPDATE`/`DELETE`.
- **Atomicidade transacional em recorrência:** função `fn_criar_reserva_recorrente` (2 a 16 semanas consecutivas) com rollback integral se qualquer semana conflitar.
- **Segurança no SGBD:** políticas de **Row Level Security (RLS)** integradas ao Supabase Auth.
- **Camada analítica SQL:** 4 `VIEWs` com CTEs, `generate_series`, `FILTER (WHERE ...)` e Window Functions (`RANK() OVER`, `SUM() OVER`).

---

## Estrutura do Monorepo (5 Partes)

| Pasta | Camada | Partes | Guia |
| :--- | :--- | :---: | :--- |
| `database/` | PostgreSQL no Supabase (migrations, triggers, views, seed, testes) | **Parte 1** | [database/README.md](file:///home/eduardo/Documentos/GitHub/siglab-ufs/database/README.md) |
| `backend/` | API REST Express + TypeScript + `pg` + Supabase Auth (Vercel) | **Partes 2 e 3** | [backend/README.md](file:///home/eduardo/Documentos/GitHub/siglab-ufs/backend/README.md) |
| `frontend/` | SPA React + Vite + TypeScript + Tailwind CSS (Vercel) | **Partes 4 e 5** | [frontend/README.md](file:///home/eduardo/Documentos/GitHub/siglab-ufs/frontend/README.md) |
| `docs/` | Requisitos, Plano, Contrato REST, OpenAPI 3.0, DER/Dicionário e Issues | **Todas** | Veja links abaixo |

## Documentação de Referência

- [Requisitos v1.0](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/REQUISITOS.md)
- [Plano de Implementação v2.1](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/PLANO_IMPLEMENTACAO.md)
- [Contrato Formal da API REST](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/CONTRATO_API.md) e [OpenAPI 3.0](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/openapi.yaml)
- [Dicionário de Dados & DER](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/DICIONARIO_DADOS.md)
- [Divisão em 5 Issues + Mensagem WhatsApp](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/ISSUES_DIVISAO_GRUPO.md)
