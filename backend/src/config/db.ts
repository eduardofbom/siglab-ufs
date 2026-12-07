import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { getEnv } from "./env";

let poolInstance: Pool | null = null;

function shouldUseSsl(databaseUrl: string): boolean {
  if (databaseUrl.includes("sslmode=disable")) {
    return false;
  }
  if (databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1")) {
    return false;
  }
  return true;
}

export function getPool(): Pool {
  if (poolInstance) {
    return poolInstance;
  }

  const { DATABASE_URL } = getEnv();
  poolInstance = new Pool({
    connectionString: DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 25_000,
    ssl: shouldUseSsl(DATABASE_URL) ? { rejectUnauthorized: false } : false,
  });

  poolInstance.on("error", (err) => {
    console.error("[SIGLab-UFS DB] Erro inesperado em cliente ocioso do pool:", err.message);
  });

  return poolInstance;
}

export async function closePool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: ReadonlyArray<unknown> = []
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, [...params]);
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export interface UserContextOptions {
  auditReason?: string | null;
}

/**
 * Executa uma transação PostgreSQL propagando o autor autenticado (`app.current_user_id`)
 * e motivo opcional (`app.audit_reason`) via `set_config(..., true)` (escopo transacional SET LOCAL)
 * para os triggers de auditoria em `log_reservas`.
 */
export async function withUserContext<T>(
  userId: number,
  fn: (client: PoolClient) => Promise<T>,
  options: UserContextOptions = {}
): Promise<T> {
  return withTransaction(async (client) => {
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [
      String(userId),
    ]);

    if (options.auditReason && options.auditReason.trim().length > 0) {
      await client.query("SELECT set_config('app.audit_reason', $1, true)", [
        options.auditReason.trim(),
      ]);
    }

    return fn(client);
  });
}
