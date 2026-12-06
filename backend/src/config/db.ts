import { Pool, type PoolClient } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL não foi definida no arquivo .env");
}

export const pool = new Pool({
  connectionString,
  ssl: {
    rejectUnauthorized: false,
  },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// Captura erros inesperados em conexões ociosas.
pool.on("error", (error) => {
  console.error("[PostgreSQL] Erro inesperado no pool:", error);
});

// Executa uma transação associada ao usuário autenticado.
export async function withUserContext<T>(
  userId: number,
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Configura o usuário somente durante esta transação.
    await client.query(
      "SELECT set_config('app.current_user_id', $1, true)",
      [String(userId)]
    );

    const result = await callback(client);

    await client.query("COMMIT");

    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}