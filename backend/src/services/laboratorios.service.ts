import { laboratoriosRepository } from "../repositories/laboratorios.repository";
import type {
  CreateLaboratorioInput,
  ListLaboratoriosQuery,
  UpdateLaboratorioInput,
} from "../schemas/laboratorios.schemas";
import type { Laboratorio, PaginatedResponse } from "../types/api";
import { AppError } from "../utils/app-error";
import { buildPaginationMeta } from "../utils/pagination";

export const laboratoriosService = {
  async list(filters: ListLaboratoriosQuery): Promise<PaginatedResponse<Laboratorio>> {
    const { items, totalItems } = await laboratoriosRepository.findAll(filters);
    return {
      data: items,
      pagination: buildPaginationMeta(filters.page, filters.pageSize, totalItems),
    };
  },

  async getById(id: number): Promise<Laboratorio> {
    const lab = await laboratoriosRepository.findById(id);
    if (!lab) {
      throw new AppError({
        status: 404,
        code: "NOT_FOUND",
        message: `Laboratório #${id} não encontrado.`,
      });
    }
    return lab;
  },

  async create(input: CreateLaboratorioInput): Promise<Laboratorio> {
    return laboratoriosRepository.create(input);
  },

  async update(id: number, input: UpdateLaboratorioInput): Promise<Laboratorio> {
    const updated = await laboratoriosRepository.update(id, input);
    if (!updated) {
      throw new AppError({
        status: 404,
        code: "NOT_FOUND",
        message: `Laboratório #${id} não encontrado.`,
      });
    }
    return updated;
  },
};
