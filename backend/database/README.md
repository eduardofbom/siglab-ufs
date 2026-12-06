# Camada de Banco de Dados — SIGLab-UFS (`database/`)

**Responsável (Parte 1):** Eduardo  
**SGBD:** PostgreSQL 15+ hospedado no **Supabase** (`siglab-ufs`, região `sa-east-1` São Paulo)

---

## Estrutura de Arquivos

| Arquivo | Descrição |
| :--- | :--- |
| `migrations/001_extensions_and_types.sql` | Extensões (`btree_gist`, `pgcrypto`) e 4 tipos `ENUM`. |
| `migrations/002_core_tables.sql` | 4 tabelas (`laboratorios`, `usuarios`, `reservas`, `log_reservas`), `CHECK`s (Seg–Sáb 07:00–22:15, 45min–3h, motivo de cancelamento) e `EXCLUDE USING gist`. |
| `migrations/003_indexes.sql` | Índices B-Tree parciais e compostos para agenda, recorrência e auditoria. |
| `migrations/004_audit_and_triggers.sql` | Auto-status por perfil, bloqueio de lab inativo/passado, `atualizado_em`, auditoria automática e trigger **append-only** em `log_reservas`. |
| `migrations/005_rpc_recurrence.sql` | `fn_criar_reserva_recorrente` (2–16 semanas atômica), `fn_cancelar_serie_reservas` e `fn_verificar_disponibilidade`. |
| `migrations/006_rls_policies.sql` | Row Level Security (RLS) integrada ao Supabase Auth (`tecnico`, `professor`, `monitor`). |
| `migrations/007_analytical_views.sql` | 4 Views (`vw_agenda_reservas`, `vw_ocupacao_laboratorios`, `vw_horarios_pico`, `vw_metricas_usuarios_perfis`). |
| `seed.sql` | Carga inicial realista (4 labs, 8 usuários, ~50 reservas, recorrências, pendências, reagendamentos e cancelamentos). |
| `scripts/verify_postgres.sql` | Bateria automatizada de 9 testes (executada em `BEGIN ... ROLLBACK` sem sujar o banco). |

## Ordem de Execução (via `psql` ou SQL Editor do Supabase)

```bash
export DATABASE_URL="postgresql://postgres.<ref>:<senha>@aws-0-sa-east-1.pooler.supabase.com:5432/postgres"

for f in database/migrations/*.sql; do
  echo "Aplicando $f..."
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"
done

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/scripts/verify_postgres.sql
```

## Contas Demo (Supabase Auth ↔ `public.usuarios`)

| Perfil | E-mail | Comportamento no Banco |
| :--- | :--- | :--- |
| `tecnico` | `tecnico@siglab.ufs.br` | Gerencia labs/usuários, aprova/cancela qualquer reserva, reservas nascem `confirmada`. |
| `professor` | `professor@siglab.ufs.br` | Reservas nascem `confirmada`, aprova pendências de monitores. |
| `monitor` | `monitor@siglab.ufs.br` | Reservas nascem `pendente` (trigger), aguardando aprovação. |

Consulte a documentação completa da modelagem em [DICIONARIO_DADOS.md](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/DICIONARIO_DADOS.md).
