import { query } from "../config/db";

interface VersionRow {
  version: string;
}

export const healthRepository = {
  async getPostgresVersion(): Promise<string> {
    const result = await query<VersionRow>("SELECT version() AS version");
    return result.rows[0]?.version ?? "PostgreSQL";
  },
};
