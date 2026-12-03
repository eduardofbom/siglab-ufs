# Backend REST — SIGLab-UFS (`backend/`)

**Stack:** Node.js 20+ · TypeScript · Express · `pg` (SQL explícito) · `@supabase/supabase-js` (Auth/JWT)  
**Deploy:** Projeto separado na Vercel com **Root Directory = `backend`**  
**Contrato Obrigatório:** [CONTRATO_API.md](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/CONTRATO_API.md) e [openapi.yaml](file:///home/eduardo/Documentos/GitHub/siglab-ufs/docs/openapi.yaml)

---

## Como rodar localmente

```bash
cd backend
cp .env.example .env
# Preencha DATABASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY
npm install
npm run dev
```

Servidor local: `http://localhost:3001/api/health`

## Divisão entre Partes 2 e 3

- **Parte 2 (Core, Auth/RBAC, `SQLSTATE` e CRUDs Base):**
  - `src/config/db.ts`, `src/config/supabase.ts`, `src/config/cors.ts`
  - `src/utils/pg-errors.ts`
  - `src/middlewares/auth.middleware.ts`, `src/middlewares/error.middleware.ts`
  - `src/routes/health.routes.ts`, `auth.routes.ts`, `laboratorios.routes.ts`, `usuarios.routes.ts`
- **Parte 3 (Reservas, Disponibilidade, Auditoria, Analytics & Raio-X):**
  - `src/routes/reservas.routes.ts`
  - `src/routes/auditoria.routes.ts`
  - `src/routes/analytics.routes.ts`
  - `src/routes/postgres-xray.routes.ts`

## Regras de Ouro da Camada Backend

1. **SQL explícito e parametrizado (`$1, $2`):** nunca concatenar strings em SQL e não introduzir ORM.
2. **Identificação do autor na auditoria:** em toda operação de escrita em `reservas`, abrir transação e executar `SET LOCAL app.current_user_id = '<id>'` para que o trigger `trg_auditar_reserva` registre o autor corretamente em `log_reservas`.
3. **Respeitar o PostgreSQL como fonte de verdade:** não duplicar validação de conflito em JS; deixe `EXCLUDE` (`23P01`), `CHECK` (`23514`) e triggers (`P0001`) responderem e traduza os erros no `error.middleware.ts`.
