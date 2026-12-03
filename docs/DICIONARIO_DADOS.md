# Dicionário de Dados & Arquitetura PostgreSQL — SIGLab-UFS

**SGBD:** PostgreSQL 15+ (hospedado no Supabase — projeto `siglab-ufs`)  
**Fuso Horário de Negócio:** `America/Maceio` (UTC-3, Sergipe)

---

## 1. Diagrama Entidade-Relacionamento (DER)

```mermaid
erDiagram
    LABORATORIOS ||--o{ RESERVAS : "recebe"
    USUARIOS ||--o{ RESERVAS : "solicita"
    RESERVAS ||--o{ LOG_RESERVAS : "registra"
    USUARIOS ||--o{ LOG_RESERVAS : "altera"

    LABORATORIOS {
        int id PK "IDENTITY"
        varchar nome UK "NOT NULL"
        int capacidade "CHECK > 0"
        tipo_laboratorio tipo "ENUM"
        boolean ativo "DEFAULT TRUE"
        timestamptz criado_em
        timestamptz atualizado_em
    }

    USUARIOS {
        int id PK "IDENTITY"
        uuid auth_user_id UK "Supabase Auth"
        varchar nome "NOT NULL"
        varchar matricula UK "NOT NULL"
        varchar email UK "NOT NULL"
        perfil_usuario perfil "ENUM"
        boolean ativo "DEFAULT TRUE"
        timestamptz criado_em
        timestamptz atualizado_em
    }

    RESERVAS {
        int id PK "IDENTITY"
        int laboratorio_id FK "ON DELETE RESTRICT"
        int usuario_id FK "ON DELETE RESTRICT"
        uuid grupo_recorrencia_id "Agrupa séries 2..16 sem"
        tstzrange periodo "EXCLUDE USING gist [)"
        varchar finalidade "NOT NULL"
        status_reserva status "ENUM"
        text motivo_cancelamento "CHECK obrigatório se cancelada"
        timestamptz criado_em
        timestamptz atualizado_em
    }

    LOG_RESERVAS {
        bigint id PK "IDENTITY (append-only)"
        int reserva_id FK "ON DELETE CASCADE"
        int alterado_por FK "ON DELETE SET NULL"
        tipo_evento_log acao "ENUM"
        status_reserva status_anterior
        status_reserva status_novo "NOT NULL"
        int laboratorio_anterior_id
        int laboratorio_novo_id
        tstzrange periodo_anterior
        tstzrange periodo_novo
        text motivo
        timestamptz alterado_em
    }
```

---

## 2. Extensões e Tipos `ENUM` (`001_extensions_and_types.sql`)

| Objeto | Tipo | Valores / Finalidade |
| :--- | :--- | :--- |
| `btree_gist` | Extension | Permite combinar operadores escalares (`=`) em `INTEGER` com operador de sobreposição (`&&`) em `TSTZRANGE` no mesmo índice GiST. |
| `perfil_usuario` | ENUM | `'professor'`, `'tecnico'`, `'monitor'` |
| `tipo_laboratorio` | ENUM | `'informatica'`, `'hardware'` |
| `status_reserva` | ENUM | `'pendente'`, `'confirmada'`, `'cancelada'` |
| `tipo_evento_log` | ENUM | `'criacao'`, `'mudanca_status'`, `'reagendamento'`, `'cancelamento'` |

---

## 3. Tabelas e Constraints (`002_core_tables.sql`)

### 3.1 `public.laboratorios`
| Coluna | Tipo | Nulo | Padrão / Constraints | Descrição |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | Não | `PRIMARY KEY GENERATED ALWAYS AS IDENTITY` | Identificador único do laboratório. |
| `nome` | `VARCHAR(50)` | Não | `UNIQUE`, `CHECK (length(trim(nome)) >= 2)` | Nome/código do lab (`D1`, `D2`, `D3`, `Hardware`, etc.). |
| `capacidade` | `INTEGER` | Não | `CHECK (capacidade > 0 AND capacidade <= 200)` | Lotação máxima de alunos/estações. |
| `tipo` | `tipo_laboratorio` | Não | — | Classificação (`informatica` ou `hardware`). |
| `ativo` | `BOOLEAN` | Não | `TRUE` | `FALSE` bloqueia novas reservas e reagendamentos. |
| `criado_em` | `TIMESTAMPTZ` | Não | `NOW()` | Data/hora de criação. |
| `atualizado_em` | `TIMESTAMPTZ` | Não | `NOW()` | Atualizado automaticamente por trigger. |

### 3.2 `public.usuarios`
| Coluna | Tipo | Nulo | Padrão / Constraints | Descrição |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | Não | `PRIMARY KEY GENERATED ALWAYS AS IDENTITY` | Identificador interno do usuário. |
| `auth_user_id` | `UUID` | Sim | `UNIQUE` | Vínculo com `auth.users(id)` do Supabase Auth. |
| `nome` | `VARCHAR(100)` | Não | `CHECK (length(trim(nome)) >= 2)` | Nome completo. |
| `matricula` | `VARCHAR(20)` | Não | `UNIQUE` | SIAPE ou matrícula discente UFS. |
| `email` | `VARCHAR(120)` | Não | `UNIQUE`, `CHECK (email ~* '^[^@]+@[^@]+\.[^@]+$')` | E-mail institucional/acesso. |
| `perfil` | `perfil_usuario` | Não | — | Define permissões e status automático de reserva. |
| `ativo` | `BOOLEAN` | Não | `TRUE` | Permite desativar usuário sem quebrar histórico. |
| `criado_em` | `TIMESTAMPTZ` | Não | `NOW()` | Data/hora de cadastro. |
| `atualizado_em` | `TIMESTAMPTZ` | Não | `NOW()` | Atualizado automaticamente por trigger. |

### 3.3 `public.reservas`
| Coluna | Tipo | Nulo | Padrão / Constraints | Descrição |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | Não | `PRIMARY KEY GENERATED ALWAYS AS IDENTITY` | Identificador da reserva. |
| `laboratorio_id` | `INTEGER` | Não | `FK -> laboratorios(id) ON DELETE RESTRICT` | Laboratório reservado. |
| `usuario_id` | `INTEGER` | Não | `FK -> usuarios(id) ON DELETE RESTRICT` | Solicitante da reserva. |
| `grupo_recorrencia_id` | `UUID` | Sim | `NULL` | UUID compartilhado por ocorrências de uma mesma série semanal. |
| `periodo` | `TSTZRANGE` | Não | Limites `[)` + `CHECK`s + `EXCLUDE USING gist` | Intervalo de início (inclusivo) a fim (exclusivo). |
| `finalidade` | `VARCHAR(200)` | Não | `CHECK (length(trim(finalidade)) >= 3)` | Descrição da aula, prova, monitoria ou atividade. |
| `status` | `status_reserva` | Não | `'pendente'` (ajustado por trigger conforme perfil) | Estado atual no ciclo de vida. |
| `motivo_cancelamento` | `TEXT` | Sim | `CHECK`: obrigatório (`>= 3 chars`) se `status = 'cancelada'` | Justificativa do cancelamento. |
| `criado_em` | `TIMESTAMPTZ` | Não | `NOW()` | Timestamp de criação. |
| `atualizado_em` | `TIMESTAMPTZ` | Não | `NOW()` | Atualizado automaticamente por trigger. |

#### Constraints de Tabela em `reservas`
- `chk_periodo_valido`: intervalo não-vazio, finito (`NOT lower_inf`, `NOT upper_inf`), `lower < upper` e limites padronizados `[)` (`lower_inc AND NOT upper_inc`).
- `chk_duracao_permitida`: `upper(periodo) - lower(periodo) BETWEEN INTERVAL '45 minutes' AND INTERVAL '3 hours'`.
- `chk_janela_funcionamento_ufs`: início e fim no mesmo dia civil em `America/Maceio`, dia da semana de **segunda a sábado** (`ISODOW BETWEEN 1 AND 6`), hora inicial `>= 07:00` e hora final `<= 22:15`.
- `chk_motivo_cancelamento_obrigatorio`: `status <> 'cancelada' OR (motivo_cancelamento IS NOT NULL AND length(trim(motivo_cancelamento)) >= 3)`.
- `excl_conflito_horario`: `EXCLUDE USING gist (laboratorio_id WITH =, periodo WITH &&) WHERE (status <> 'cancelada')` — dispara `SQLSTATE 23P01` em qualquer sobreposição concorrente.

### 3.4 `public.log_reservas` *(Append-Only)*
| Coluna | Tipo | Nulo | Descrição |
| :--- | :--- | :---: | :--- |
| `id` | `BIGINT` | Não | `PRIMARY KEY GENERATED ALWAYS AS IDENTITY` |
| `reserva_id` | `INTEGER` | Não | `FK -> reservas(id) ON DELETE CASCADE` |
| `alterado_por` | `INTEGER` | Sim | `FK -> usuarios(id) ON DELETE SET NULL` (autor da mudança via `app.current_user_id` ou `auth.uid()`) |
| `acao` | `tipo_evento_log` | Não | `'criacao'`, `'mudanca_status'`, `'reagendamento'` ou `'cancelamento'` |
| `status_anterior` | `status_reserva` | Sim | `NULL` na criação |
| `status_novo` | `status_reserva` | Não | Status após a operação |
| `laboratorio_anterior_id` | `INTEGER` | Sim | Lab anterior (relevante em reagendamentos) |
| `laboratorio_novo_id` | `INTEGER` | Sim | Lab após a operação |
| `periodo_anterior` | `TSTZRANGE` | Sim | Período anterior |
| `periodo_novo` | `TSTZRANGE` | Sim | Período após a operação |
| `motivo` | `TEXT` | Sim | Motivo do cancelamento ou observação de reagendamento |
| `alterado_em` | `TIMESTAMPTZ` | Não | Timestamp exato da auditoria |

---

## 4. Índices (`003_indexes.sql`)

| Índice | Tabela | Tipo | Finalidade |
| :--- | :--- | :--- | :--- |
| `excl_conflito_horario` | `reservas` | GiST (parcial) | Garante unicidade temporal e acelera buscas de disponibilidade (`&&`). |
| `idx_reservas_ativas_lab_inicio` | `reservas` | B-Tree parcial | Listagem rápida da agenda ativa ordenada por início (`WHERE status <> 'cancelada'`). |
| `idx_reservas_usuario_status` | `reservas` | B-Tree | Filtros de "Minhas Reservas" e fila de pendências. |
| `idx_reservas_grupo_recorrencia` | `reservas` | B-Tree parcial | Cancelamento em lote e consulta de séries (`WHERE grupo_recorrencia_id IS NOT NULL`). |
| `idx_log_reservas_reserva_data` | `log_reservas` | B-Tree | Timeline instantânea por reserva (`reserva_id, alterado_em DESC`). |
| `idx_log_reservas_acao_data` | `log_reservas` | B-Tree | Auditoria global filtrada por tipo de evento e período. |

---

## 5. Triggers e Funções PL/pgSQL (`004` e `005`)

- `fn_atualizar_timestamp()` — atualiza `atualizado_em = NOW()` em `laboratorios`, `usuarios` e `reservas`.
- `fn_validar_e_preparar_reserva()` (`BEFORE INSERT OR UPDATE ON reservas`):
  - Valida laboratório `ativo = TRUE` e usuário `ativo = TRUE`.
  - No `INSERT`: bloqueia reservas no passado (exceto quando `app.bypass_past_check = 'on'` durante carga histórica de seed) e define `status` automático (`professor`/`tecnico` → `'confirmada'`; `monitor` → `'pendente'`).
  - No `UPDATE`: bloqueia reagendamento/cancelamento de reservas já encerradas/passadas (`lower(OLD.periodo) <= NOW()` quando não estiver em modo seed) e bloqueia reativação de reserva já cancelada.
- `fn_auditar_reserva()` (`AFTER INSERT OR UPDATE ON reservas`) — grava automaticamente em `log_reservas` identificando se foi `criacao`, `cancelamento`, `reagendamento` ou `mudanca_status`, usando `app.current_user_id` ou `auth.uid()`.
- `fn_bloquear_alteracao_log_reservas()` (`BEFORE UPDATE OR DELETE ON log_reservas`) — garante imutabilidade (**append-only**) lançando `SQLSTATE P0001`.
- `fn_criar_reserva_recorrente(...)` — cria de **2 a 16 semanas** consecutivas sob o mesmo `grupo_recorrencia_id` em transação atômica; se qualquer semana colidir (`23P01`), executa rollback total detalhando a semana e data conflitante.
- `fn_cancelar_serie_reservas(...)` — cancela atomicamente todas as ocorrências futuras ativas de um `grupo_recorrencia_id` com motivo obrigatório.
- `fn_verificar_disponibilidade(p_inicio, p_fim)` — retorna todos os laboratórios com status `disponivel` booleano e motivo de indisponibilidade usando operador `&&`.

---

## 6. Views SQL (`007_analytical_views.sql`)

1. **`vw_agenda_reservas`**: join completo de `reservas` + `laboratorios` + `usuarios`, expondo `inicio`, `fim` e `duracao_minutos`.
2. **`vw_ocupacao_laboratorios`**: usa CTE + `FILTER (WHERE ...)` para calcular reservas ativas, canceladas, horas reservadas, taxa de cancelamento e **taxa percentual de ocupação** considerando a janela de `15,25h/dia` (07:00–22:15) nos dias úteis/sábado dos últimos 30 dias.
3. **`vw_horarios_pico`**: usa `generate_series` (dias `1..6` × horas `7..21`) + `LEFT JOIN` para gerar a matriz completa sem lacunas do mapa de calor.
4. **`vw_metricas_usuarios_perfis`**: usa `RANK() OVER (ORDER BY horas_alocadas DESC)` e `SUM() OVER` para ranking de usuários e consolidação por perfil (`professor`, `tecnico`, `monitor`).
