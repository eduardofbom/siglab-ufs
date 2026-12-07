import { healthRepository } from "../repositories/health.repository";

export const healthService = {
  async check() {
    const rawVersion = await healthRepository.getPostgresVersion();
    const shortVersion = rawVersion.split(",")[0] ?? rawVersion;
    return {
      status: "ok",
      database: "connected",
      postgresVersion: shortVersion,
      timestamp: new Date().toISOString(),
    };
  },
};
