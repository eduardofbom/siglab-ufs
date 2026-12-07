# Contrato Formal da API REST — SIGLab-UFS

**Versão:** 1.1 (Atualizado após Alinhamento de Backend — Sprint `2026-W49`)  
**Base URL Local:** `http://localhost:3001/api`  
**Base URL Produção (Vercel):** `https://<projeto-api>.vercel.app/api`  
**Formato:** `application/json; charset=utf-8`  
**Fuso Horário de Negócio:** `America/Maceio` (UTC-3). Todas as datas trafegam em **ISO-8601 com offset ou UTC** (ex.: `2026-12-07T08:00:00-03:00`).  
**Paginação Padrão (todos os `GET` de listagem):** `{ "data": [...], "pagination": { "page": 1, "pageSize": 20, "totalItems": 42, "totalPages": 3 } }`.

---

## 1. Convenções Gerais

### 1.1 Autenticação e Headers
Todas as rotas protegidas exigem o token JWT emitido pelo Supabase Auth:
```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

### 1.2 Padrão Único de Resposta de Erro (Integração direta com `SQLSTATE` do PostgreSQL)
Sempre que ocorrer erro (seja validação da API ou bloqueio nativo do PostgreSQL), o backend **DEVE** retornar exatamente esta estrutura:

```json
{
  "error": "Conflito de horário: já existe uma reserva ativa para este laboratório no período informado.",
  "code": "RESERVATION_CONFLICT",
  "pgCode": "23P01",
  "constraint": "excl_conflito_horario",
  "detail": "Key (laboratorio_id, periodo)=(1, [\"2026-12-07 11:00:00+00\",\"2026-12-07 13:00:00+00\")) conflicts with existing key..."
}
```

#### Tabela de Mapeamento `SQLSTATE` → HTTP
| `pgCode` | Significado no PostgreSQL | HTTP | `code` da API |
| :--- | :--- | :---: | :--- |
| `23P01` | Violação de `EXCLUDE` (`excl_conflito_horario`) | `409` | `RESERVATION_CONFLICT` |
| `23505` | Violação de `UNIQUE` (matrícula, e-mail, nome do lab) | `409` | `DUPLICATE_RESOURCE` |
| `23514` | Violação de `CHECK` (fora de 07:00–22:15, < 45min ou > 3h) | `400` | `CHECK_VIOLATION` |
| `23503` | Violação de `FOREIGN KEY` (`ON DELETE RESTRICT`) | `409` | `FOREIGN_KEY_VIOLATION` |
| `P0001` | Exceção de Trigger/PL/pgSQL (lab inativo, passado, log imutável, recorrência) | `422` | `BUSINESS_RULE_VIOLATION` |
| `42501` | Permissão negada / RLS | `403` | `FORBIDDEN` |

### 1.3 Tipos Compartilhados (Enums)
- `PerfilUsuario`: `"professor" | "tecnico" | "monitor"`
- `TipoLaboratorio`: `"informatica" | "hardware"`
- `StatusReserva`: `"pendente" | "confirmada" | "cancelada"`
- `TipoEventoLog`: `"criacao" | "mudanca_status" | "reagendamento" | "cancelamento"`

---

## 2. Endpoints — Parte 2 (Backend: Core, Auth, Laboratórios e Usuários)

### 2.1 Healthcheck
- **`GET /api/health`** *(Público)*
  - **200 OK:**
    ```json
    {
      "status": "ok",
      "database": "connected",
      "postgresVersion": "PostgreSQL 15.x",
      "timestamp": "2026-12-02T20:30:00-03:00"
    }
    ```

### 2.2 Autenticação Híbrida
- **`POST /api/auth/login`** *(Público)*
  - **Request:**
    ```json
    {
      "email": "tecnico@siglab.ufs.br",
      "password": "string"
    }
    ```
  - **200 OK:**
    ```json
    {
      "accessToken": "eyJhbGciOi...",
      "refreshToken": "v1.MR...",
      "usuario": {
        "id": 1,
        "nome": "Carlos Henrique (Técnico)",
        "matricula": "TEC2024001",
        "email": "tecnico@siglab.ufs.br",
        "perfil": "tecnico",
        "ativo": true
      }
    }
    ```
  - **401 Unauthorized:** credenciais inválidas ou usuário inativo.

- **`POST /api/auth/refresh`** *(Público)*
  - **Request:** `{ "refreshToken": "v1.MR..." }`
  - **200 OK:** retorna novos `{ "accessToken", "refreshToken", "usuario" }`.
  - **401 Unauthorized:** refresh token inválido/expirado ou usuário inativo.

- **`GET /api/auth/me`** *(Autenticado)*
  - **200 OK:** retorna o objeto `usuario` completo do usuário autenticado.

- **`POST /api/auth/logout`** *(Autenticado)*
  - **204 No Content**

- **`GET /api/auth/demo-accounts`** *(Público — apenas para botões rápidos na tela de login híbrido)*
  - **200 OK:**
    ```json
    {
      "accounts": [
        { "label": "Técnico (Admin)", "perfil": "tecnico", "email": "tecnico@siglab.ufs.br", "resumo": "Gerencia labs, usuários, aprova e cancela reservas" },
        { "label": "Professor", "perfil": "professor", "email": "professor@siglab.ufs.br", "resumo": "Reservas auto-confirmadas e aprova monitores" },
        { "label": "Monitor", "perfil": "monitor", "email": "monitor@siglab.ufs.br", "resumo": "Reservas entram como pendentes de aprovação" }
      ]
    }
    ```

### 2.3 Laboratórios (CRUD Completo)
- **`GET /api/laboratorios`** *(Autenticado)*
  - **Query params opcionais:** `?ativo=true|false&tipo=informatica|hardware&page=1&pageSize=20` *(teto `pageSize`: 200)*
  - **200 OK:**
    ```json
    {
      "data": [
        {
          "id": 1,
          "nome": "D1",
          "capacidade": 30,
          "tipo": "informatica",
          "ativo": true,
          "criado_em": "2026-12-01T10:00:00-03:00",
          "atualizado_em": "2026-12-01T10:00:00-03:00"
        }
      ],
      "pagination": { "page": 1, "pageSize": 20, "totalItems": 4, "totalPages": 1 }
    }
    ```

- **`GET /api/laboratorios/:id`** *(Autenticado)*
  - **200 OK:** objeto do laboratório. **404 Not Found** se inexistente.

- **`POST /api/laboratorios`** *(Perfil: `tecnico`)*
  - **Request:**
    ```json
    {
      "nome": "D4",
      "capacidade": 25,
      "tipo": "informatica",
      "ativo": true
    }
    ```
  - **201 Created:** objeto criado.
  - **409 Conflict (`23505`):** nome já existente.
  - **400 Bad Request (`23514`):** `capacidade <= 0`.

- **`PATCH /api/laboratorios/:id`** *(Perfil: `tecnico`)*
  - **Request (campos parciais):**
    ```json
    {
      "nome": "D1",
      "capacidade": 32,
      "tipo": "informatica",
      "ativo": false
    }
    ```
  - **200 OK:** objeto atualizado.

### 2.4 Usuários (CRUD Completo)
- **`GET /api/usuarios`** *(Perfis: `tecnico`, `professor`)*
  - **Query params opcionais:** `?perfil=professor|tecnico|monitor&ativo=true|false&busca=texto&page=1&pageSize=20` *(teto `pageSize`: 200)*
  - **200 OK:**
    ```json
    {
      "data": [
        {
          "id": 2,
          "nome": "Profa. Ana Beatriz",
          "matricula": "SIAPE102938",
          "email": "professor@siglab.ufs.br",
          "perfil": "professor",
          "ativo": true,
          "criado_em": "2026-12-01T10:00:00-03:00"
        }
      ],
      "pagination": { "page": 1, "pageSize": 20, "totalItems": 8, "totalPages": 1 }
    }
    ```

- **`POST /api/usuarios`** *(Perfil: `tecnico`)*
  - **Request:**
    ```json
    {
      "nome": "João Pedro",
      "matricula": "202300045123",
      "email": "joao.pedro@siglab.ufs.br",
      "perfil": "monitor",
      "senhaInicial": "Siglab@2026"
    }
    ```
  - **201 Created:** objeto criado.
  - **409 Conflict (`23505`):** matrícula ou e-mail duplicado.

- **`PATCH /api/usuarios/:id`** *(Perfil: `tecnico`)*
  - **Request (campos parciais):** `{ "nome", "matricula", "email", "perfil", "ativo" }`
  - **200 OK:** objeto atualizado.

---

## 3. Endpoints — Parte 3 (Backend: Reservas, Disponibilidade, Auditoria, Analytics & Raio-X)

### 3.1 Reservas (Pontuais, Recorrentes, Disponibilidade e Ciclo de Vida)

#### Objeto Padrão `ReservaItem` (retornado via `vw_agenda_reservas`)
```json
{
  "id": 42,
  "laboratorio_id": 1,
  "laboratorio_nome": "D1",
  "laboratorio_tipo": "informatica",
  "usuario_id": 2,
  "usuario_nome": "Profa. Ana Beatriz",
  "usuario_perfil": "professor",
  "grupo_recorrencia_id": null,
  "inicio": "2026-12-07T08:00:00-03:00",
  "fim": "2026-12-07T09:40:00-03:00",
  "duracao_minutos": 100,
  "finalidade": "Aula prática de Banco de Dados II",
  "status": "confirmada",
  "motivo_cancelamento": null,
  "criado_em": "2026-12-02T18:00:00-03:00",
  "atualizado_em": "2026-12-02T18:00:00-03:00"
}
```

- **`GET /api/reservas`** *(Autenticado)*
  - **Query params opcionais:**
    - `laboratorio_id` (number)
    - `usuario_id` (number)
    - `status` (`pendente` | `confirmada` | `cancelada`)
    - `de` (ISO-8601 — início da janela)
    - `ate` (ISO-8601 — fim da janela)
    - `incluir_canceladas` (`true` | `false`, padrão `true`)
    - `grupo_recorrencia_id` (UUID)
    - `busca` (string — finalidade, docente ou laboratório)
    - `page` (number, padrão `1`), `pageSize` (number, padrão `20`, teto `200` ou `500` quando `de`/`ate` informados)
  - **200 OK:** `{ "data": ReservaItem[], "pagination": { "page": 1, "pageSize": 20, "totalItems": 42, "totalPages": 3 } }`

- **`GET /api/reservas/:id`** *(Autenticado)*
  - **200 OK:** `ReservaItem` + opcionalmente `historico` resumido.

- **`GET /api/reservas/disponibilidade`** *(Autenticado)*
  - **Query params obrigatórios:** `?inicio=2026-12-07T14:00:00-03:00&fim=2026-12-07T16:00:00-03:00`
  - **Regra no Postgres:** verifica sobreposição usando `periodo && tstzrange($1, $2, '[)')` para reservas `status <> 'cancelada'`.
  - **200 OK:**
    ```json
    {
      "inicio": "2026-12-07T14:00:00-03:00",
      "fim": "2026-12-07T16:00:00-03:00",
      "laboratorios": [
        { "id": 1, "nome": "D1", "tipo": "informatica", "capacidade": 30, "ativo": true, "disponivel": false, "motivo": "Conflito com reserva #42 (14:00–15:40)" },
        { "id": 2, "nome": "D2", "tipo": "informatica", "capacidade": 30, "ativo": true, "disponivel": true, "motivo": null },
        { "id": 4, "nome": "Hardware", "tipo": "hardware", "capacidade": 20, "ativo": false, "disponivel": false, "motivo": "Laboratório em manutenção" }
      ]
    }
    ```

- **`POST /api/reservas`** *(Autenticado — todos os perfis; `usuario_id` opcional permitido apenas para `tecnico`)*
  - **Regra no banco:** trigger define `status = 'confirmada'` para `professor`/`tecnico` e `status = 'pendente'` para `monitor`.
  - **Request:**
    ```json
    {
      "laboratorio_id": 1,
      "usuario_id": 2,
      "inicio": "2026-12-07T14:00:00-03:00",
      "fim": "2026-12-07T16:00:00-03:00",
      "finalidade": "Monitoria de Engenharia de Dados"
    }
    ```
  - **201 Created:** `ReservaItem` criado.
  - **409 Conflict (`23P01`):** conflito de horário (`excl_conflito_horario`).
  - **400 Bad Request (`23514`):** fora de 07:00–22:15 ou duração fora de 45min–3h.
  - **422 Unprocessable Entity (`P0001`):** laboratório inativo ou início no passado.

- **`POST /api/reservas/recorrentes`** *(Autenticado — todos os perfis; `usuario_id` opcional permitido apenas para `tecnico`)*
  - **Regra no banco:** invoca RPC `fn_criar_reserva_recorrente(...)` em transação atômica (tudo ou nada), aceitando de **2 a 16 semanas** consecutivas.
  - **Request:**
    ```json
    {
      "laboratorio_id": 2,
      "usuario_id": 2,
      "inicio": "2026-12-08T10:00:00-03:00",
      "fim": "2026-12-08T12:00:00-03:00",
      "finalidade": "Disciplina de Sistemas Operacionais",
      "semanas": 4
    }
    ```
  - **201 Created:**
    ```json
    {
      "grupo_recorrencia_id": "a1b2c3d4-...",
      "quantidade_criada": 4,
      "reservas": [ /* 4 ReservaItem */ ]
    }
    ```
  - **409 Conflict (`23P01`):** rollback total executado; `error` e `detail` informam qual semana/data colidiu.

- **`PATCH /api/reservas/:id/aprovar`** *(Perfis: `tecnico`, `professor`)*
  - **200 OK:** `ReservaItem` atualizado para `confirmada` (trigger registra em `log_reservas`).

- **`PATCH /api/reservas/:id/reagendar`** *(Dono da reserva ou `tecnico`)*
  - **Request:**
    ```json
    {
      "laboratorio_id": 2,
      "inicio": "2026-12-08T14:00:00-03:00",
      "fim": "2026-12-08T16:00:00-03:00",
      "motivo": "Troca de sala solicitada pelo departamento"
    }
    ```
  - **200 OK:** `ReservaItem` atualizado (trigger grava `periodo_anterior` → `periodo_novo`).
  - **409 Conflict (`23P01`):** novo horário em conflito.

- **`PATCH /api/reservas/:id/cancelar`** *(Dono da reserva ou `tecnico`)*
  - **Request:**
    ```json
    {
      "motivo": "Aula transferida para auditório",
      "cancelar_serie": false
    }
    ```
    *(Se `cancelar_serie = true` e a reserva tiver `grupo_recorrencia_id`, cancela todas as ocorrências futuras ativas da série em transação única.)*
  - **200 OK:** `{ "canceladas": 1, "reservas": [ /* ReservaItem */ ] }`

### 3.2 Auditoria (`log_reservas`)
- **`GET /api/auditoria`** *(Autenticado)*
  - **Query params opcionais:** `?reserva_id=42&laboratorio_id=1&alterado_por=1&acao=criacao|mudanca_status|reagendamento|cancelamento&de=...&ate=...&page=1&pageSize=20` *(teto `pageSize`: 200)*
  - **200 OK:**
    ```json
    {
      "data": [
        {
          "id": 105,
          "reserva_id": 42,
          "laboratorio_nome": "D1",
          "acao": "mudanca_status",
          "status_anterior": "pendente",
          "status_novo": "confirmada",
          "laboratorio_anterior_id": 1,
          "laboratorio_novo_id": 1,
          "periodo_anterior_inicio": "2026-12-07T08:00:00-03:00",
          "periodo_anterior_fim": "2026-12-07T09:40:00-03:00",
          "periodo_novo_inicio": "2026-12-07T08:00:00-03:00",
          "periodo_novo_fim": "2026-12-07T09:40:00-03:00",
          "alterado_por_nome": "Carlos Henrique (Técnico)",
          "motivo": null,
          "alterado_em": "2026-12-02T19:15:00-03:00"
        }
      ],
      "pagination": { "page": 1, "pageSize": 20, "totalItems": 105, "totalPages": 6 }
    }
    ```

- **`GET /api/reservas/:id/auditoria`** *(Autenticado)*
  - **200 OK:** timeline ordenada cronologicamente dos eventos daquela reserva.

### 3.3 Analytics (Consultas diretas às Views SQL)
- **`GET /api/analytics/resumo`** *(Autenticado)*
  - **Query params opcionais:** `?dias=30` *(consulta exclusivamente as 3 `VIEWs` com janela fixa de 30 dias)*
  - **200 OK:** agrega os dados das 3 views analíticas em uma resposta pronta para o Dashboard:
    ```json
    {
      "janela_dias": 30,
      "kpis": {
        "taxa_ocupacao_media_pct": 42.5,
        "total_reservas_ativas": 48,
        "total_pendentes": 5,
        "taxa_cancelamento_pct": 11.1,
        "total_horas_reservadas": 92.5
      },
      "ocupacao_por_laboratorio": [
        {
          "laboratorio_id": 1,
          "laboratorio_nome": "D1",
          "tipo": "informatica",
          "reservas_ativas": 18,
          "reservas_canceladas": 2,
          "horas_reservadas": 34.5,
          "taxa_ocupacao_pct": 56.4,
          "taxa_cancelamento_pct": 10.0
        }
      ],
      "horarios_pico": [
        {
          "dia_semana": 1,
          "dia_label": "Seg",
          "hora": 14,
          "total_reservas": 7
        }
      ],
      "metricas_perfis": [
        {
          "perfil": "professor",
          "total_reservas": 28,
          "horas_alocadas": 54.0,
          "taxa_cancelamento_pct": 7.1
        }
      ],
      "ranking_usuarios": [
        {
          "ranking": 1,
          "usuario_id": 2,
          "usuario_nome": "Profa. Ana Beatriz",
          "perfil": "professor",
          "total_reservas": 14,
          "horas_alocadas": 26.5,
          "taxa_cancelamento_pct": 7.1
        }
      ]
    }
    ```

### 3.4 Raio-X do PostgreSQL (Demonstração Didática ao Vivo)
- **`GET /api/postgres-xray/metadata`** *(Autenticado)*
  - **200 OK:** retorna os trechos reais de SQL (`constraints`, `triggers`, `funcoes`, `views`) extraídos do banco/catálogo (`pg_constraint`, `pg_trigger`, `pg_views`) para exibição com syntax highlight no frontend.
    ```json
    {
      "items": [
        {
          "categoria": "constraint",
          "nome": "excl_conflito_horario",
          "descricao": "Bloqueio nativo de sobreposição de horários via GiST + tstzrange",
          "sql": "EXCLUDE USING gist (laboratorio_id WITH =, periodo WITH &&) WHERE (status <> 'cancelada')"
        }
      ]
    }
    ```

- **`POST /api/postgres-xray/simular-conflito`** *(Autenticado)*
  - **Comportamento:** seleciona uma reserva ativa real (ou a informada em `{ "reserva_id": 42 }`) e tenta executar um `INSERT` real conflitante contra o PostgreSQL para provar o bloqueio nativo.
  - **200 OK (demonstração capturada com sucesso):**
    ```json
    {
      "bloqueadoPeloPostgres": true,
      "sqlExecutado": "INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade) VALUES (...)",
      "pgCode": "23P01",
      "constraint": "excl_conflito_horario",
      "mensagemPostgres": "conflicting key value violates exclusion constraint \"excl_conflito_horario\"",
      "detail": "Key (laboratorio_id, periodo)=... conflicts with existing key...",
      "reservaBaseId": 42,
      "registrosAlterados": 0
    }
    ```

- **`POST /api/postgres-xray/simular-imutabilidade-log`** *(Autenticado)*
  - **Comportamento:** tenta executar um `DELETE` real no registro mais recente de `log_reservas` em transação com `ROLLBACK` para provar o bloqueio pelo trigger **append-only**.
  - **200 OK (bloqueio comprovado):**
    ```json
    {
      "bloqueadoPeloPostgres": true,
      "sqlExecutado": "DELETE FROM log_reservas WHERE id = 105",
      "pgCode": "P0001",
      "trigger": "trg_bloquear_alteracao_log_reservas",
      "mensagemPostgres": "A tabela log_reservas é imutável (append-only): operações de DELETE são proibidas.",
      "registrosAlterados": 0
    }
    ```

- **`POST /api/postgres-xray/simular-recorrencia-rollback`** *(Autenticado)*
  - **Comportamento:** em transação isolada com `ROLLBACK`, planta um conflito na semana 3 de 4, invoca `fn_criar_reserva_recorrente` e comprova que o PostgreSQL executa rollback atômico (`23P01`) sem persistir nenhuma das semanas anteriores.
  - **200 OK (rollback atômico comprovado):**
    ```json
    {
      "bloqueadoPeloPostgres": true,
      "sqlExecutado": "SELECT * FROM fn_criar_reserva_recorrente(..., p_semanas := 4)",
      "pgCode": "23P01",
      "constraint": "excl_conflito_horario",
      "semanasSolicitadas": 4,
      "semanaConflitante": 3,
      "mensagemPostgres": "Conflito de horário na semana 3 de 4...",
      "detail": "...",
      "reservasPersistidas": 0
    }
    ```
