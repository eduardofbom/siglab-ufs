import { auditoriaRepository } from "../repositories/auditoria.repository";
import { reservasRepository } from "../repositories/reservas.repository";
import type { ListAuditoriaQuery } from "../schemas/auditoria.schemas";
import type { LogReservaItem, PaginatedResponse } from "../types/api";
import { AppError } from "../utils/app-error";
import { buildPaginationMeta } from "../utils/pagination";

export const auditoriaService = {
  async list(filters: ListAuditoriaQuery): Promise<PaginatedResponse<LogReservaItem>> {
    const { items, totalItems } = await auditoriaRepository.findAll(filters);
    return {
      data: items,
      pagination: buildPaginationMeta(filters.page, filters.pageSize, totalItems),
    };
  },

  async listByReservaId(reservaId: number): Promise<{ data: LogReservaItem[] }> {
    const reserva = await reservasRepository.findById(reservaId);
    if (!reserva) {
      throw new AppError({
        status: 404,
        code: "NOT_FOUND",
        message: `Reserva #${reservaId} não encontrada.`,
      });
    }

    const items = await auditoriaRepository.findByReservaId(reservaId);
    return { data: items };
  },
};
