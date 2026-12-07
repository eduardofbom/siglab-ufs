import { postgresXrayRepository } from "../repositories/postgres-xray.repository";
import type {
  SimulacaoConflitoResponse,
  SimulacaoImutabilidadeResponse,
  SimulacaoRecorrenciaRollbackResponse,
  XrayMetadataItem,
} from "../types/api";

export const postgresXrayService = {
  async getMetadata(): Promise<{ items: XrayMetadataItem[] }> {
    const items = await postgresXrayRepository.getMetadata();
    return { items };
  },

  async simulateConflict(
    actorId: number,
    reservaId?: number
  ): Promise<SimulacaoConflitoResponse> {
    return postgresXrayRepository.simulateConflict(actorId, reservaId);
  },

  async simulateLogImmutability(): Promise<SimulacaoImutabilidadeResponse> {
    return postgresXrayRepository.simulateLogImmutability();
  },

  async simulateRecurrenceRollback(
    actorId: number
  ): Promise<SimulacaoRecorrenciaRollbackResponse> {
    return postgresXrayRepository.simulateRecurrenceRollback(actorId);
  },
};
