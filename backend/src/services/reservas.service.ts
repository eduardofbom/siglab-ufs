import { withUserContext } from "../config/db";
import {
  reservasRepository,
  type LockedReservaRow,
} from "../repositories/reservas.repository";
import type {
  CancelarReservaInput,
  CreateRecorrenteInput,
  CreateReservaInput,
  DisponibilidadeQuery,
  ListReservasQuery,
  ReagendarReservaInput,
} from "../schemas/reservas.schemas";
import type {
  AuthenticatedUsuario,
  CancelarReservaResponse,
  DisponibilidadeResponse,
  PaginatedResponse,
  ReservaItem,
  ReservaRecorrenteResponse,
  StatusReserva,
} from "../types/api";
import { AppError } from "../utils/app-error";
import { buildPaginationMeta } from "../utils/pagination";

function resolveTargetUsuarioId(
  requestedUserId: number | undefined,
  actor: AuthenticatedUsuario
): number {
  if (requestedUserId === undefined || requestedUserId === actor.id) {
    return actor.id;
  }
  if (actor.perfil !== "tecnico") {
    throw new AppError({
      status: 403,
      code: "FORBIDDEN",
      message: "Apenas técnicos podem criar reservas em nome de outro usuário.",
    });
  }
  return requestedUserId;
}

function assertOwnerOrTecnico(
  reserva: Pick<LockedReservaRow, "usuario_id">,
  actor: AuthenticatedUsuario,
  actionLabel: string
): void {
  if (actor.perfil === "tecnico" || reserva.usuario_id === actor.id) {
    return;
  }
  throw new AppError({
    status: 403,
    code: "FORBIDDEN",
    message: `Apenas o solicitante da reserva ou um técnico pode ${actionLabel}.`,
  });
}

export interface ReservasServiceDeps {
  repo: typeof reservasRepository;
  runWithUserContext: typeof withUserContext;
}

const defaultDeps: ReservasServiceDeps = {
  repo: reservasRepository,
  runWithUserContext: withUserContext,
};

export function createReservasService(deps: ReservasServiceDeps = defaultDeps) {
  return {
    async list(filters: ListReservasQuery): Promise<PaginatedResponse<ReservaItem>> {
      const { items, totalItems } = await deps.repo.findAll(filters);
      return {
        data: items,
        pagination: buildPaginationMeta(filters.page, filters.pageSize, totalItems),
      };
    },

    async getById(id: number): Promise<ReservaItem> {
      const reserva = await deps.repo.findById(id);
      if (!reserva) {
        throw new AppError({
          status: 404,
          code: "NOT_FOUND",
          message: `Reserva #${id} não encontrada.`,
        });
      }
      return reserva;
    },

    async checkAvailability(
      query: DisponibilidadeQuery
    ): Promise<DisponibilidadeResponse> {
      const laboratorios = await deps.repo.checkAvailability(
        query.inicio,
        query.fim
      );
      return {
        inicio: query.inicio,
        fim: query.fim,
        laboratorios,
      };
    },

    async create(
      input: CreateReservaInput,
      actor: AuthenticatedUsuario
    ): Promise<ReservaItem> {
      const targetUsuarioId = resolveTargetUsuarioId(input.usuario_id, actor);

      return deps.runWithUserContext(actor.id, async (client) => {
        const insertedId = await deps.repo.insertPontual(client, {
          laboratorio_id: input.laboratorio_id,
          usuario_id: targetUsuarioId,
          inicio: input.inicio,
          fim: input.fim,
          finalidade: input.finalidade,
        });

        const created = await deps.repo.findById(insertedId, client);
        if (!created) {
          throw new AppError({
            status: 500,
            code: "INTERNAL_ERROR",
            message: "Reserva criada, mas não foi possível carregá-la da view.",
          });
        }
        return created;
      });
    },

    async createRecorrente(
      input: CreateRecorrenteInput,
      actor: AuthenticatedUsuario
    ): Promise<ReservaRecorrenteResponse> {
      const targetUsuarioId = resolveTargetUsuarioId(input.usuario_id, actor);

      return deps.runWithUserContext(actor.id, async (client) => {
        const { grupoRecorrenciaId, ids } = await deps.repo.insertRecorrente(
          client,
          {
            laboratorio_id: input.laboratorio_id,
            usuario_id: targetUsuarioId,
            inicio: input.inicio,
            fim: input.fim,
            finalidade: input.finalidade,
            semanas: input.semanas,
          }
        );

        const reservas = await deps.repo.findByIds(ids, client);
        return {
          grupo_recorrencia_id: grupoRecorrenciaId,
          quantidade_criada: reservas.length,
          reservas,
        };
      });
    },

    async approve(id: number, actor: AuthenticatedUsuario): Promise<ReservaItem> {
      if (actor.perfil !== "tecnico" && actor.perfil !== "professor") {
        throw new AppError({
          status: 403,
          code: "FORBIDDEN",
          message: "Apenas técnicos e professores podem aprovar reservas pendentes.",
        });
      }

      return deps.runWithUserContext(actor.id, async (client) => {
        const locked = await deps.repo.lockByIdForUpdate(client, id);
        if (!locked) {
          throw new AppError({
            status: 404,
            code: "NOT_FOUND",
            message: `Reserva #${id} não encontrada.`,
          });
        }

        if (locked.status !== "pendente") {
          throw new AppError({
            status: 422,
            code: "BUSINESS_RULE_VIOLATION",
            message: `Apenas reservas com status 'pendente' podem ser aprovadas (status atual: '${locked.status}').`,
          });
        }

        await deps.repo.approve(client, id);
        const updated = await deps.repo.findById(id, client);
        return updated!;
      });
    },

    async reschedule(
      id: number,
      input: ReagendarReservaInput,
      actor: AuthenticatedUsuario
    ): Promise<ReservaItem> {
      return deps.runWithUserContext(
        actor.id,
        async (client) => {
          const locked = await deps.repo.lockByIdForUpdate(client, id);
          if (!locked) {
            throw new AppError({
              status: 404,
              code: "NOT_FOUND",
              message: `Reserva #${id} não encontrada.`,
            });
          }

          assertOwnerOrTecnico(locked, actor, "reagendar esta reserva");

          if (locked.status === "cancelada") {
            throw new AppError({
              status: 422,
              code: "BUSINESS_RULE_VIOLATION",
              message: "Não é possível reagendar uma reserva já cancelada.",
            });
          }

          // Decisão #6: monitor reagendando reserva já confirmada volta para pendente;
          // demais casos preservam a coluna `status` sem sobrescrever concorrentemente.
          const nextStatus: StatusReserva | undefined =
            actor.perfil === "monitor" && locked.status === "confirmada"
              ? "pendente"
              : undefined;

          await deps.repo.reschedule(client, {
            id,
            laboratorio_id: input.laboratorio_id,
            inicio: input.inicio,
            fim: input.fim,
            status: nextStatus,
          });

          const updated = await deps.repo.findById(id, client);
          return updated!;
        },
        { auditReason: input.motivo }
      );
    },

    async cancel(
      id: number,
      input: CancelarReservaInput,
      actor: AuthenticatedUsuario
    ): Promise<CancelarReservaResponse> {
      return deps.runWithUserContext(actor.id, async (client) => {
        const locked = await deps.repo.lockByIdForUpdate(client, id);
        if (!locked) {
          throw new AppError({
            status: 404,
            code: "NOT_FOUND",
            message: `Reserva #${id} não encontrada.`,
          });
        }

        assertOwnerOrTecnico(locked, actor, "cancelar esta reserva");

        if (locked.status === "cancelada") {
          throw new AppError({
            status: 422,
            code: "BUSINESS_RULE_VIOLATION",
            message: "Esta reserva já se encontra cancelada.",
          });
        }

        if (input.cancelar_serie && locked.grupo_recorrencia_id) {
          if (actor.perfil !== "tecnico") {
            const owners = await deps.repo.findDistinctActiveSeriesOwners(
              client,
              locked.grupo_recorrencia_id
            );
            const hasForeignOccurrence = owners.some(
              (ownerId) => ownerId !== actor.id
            );
            if (hasForeignOccurrence) {
              throw new AppError({
                status: 403,
                code: "FORBIDDEN",
                message:
                  "Você não tem permissão para cancelar ocorrências de terceiros nesta série.",
              });
            }
          }

          const cancelledIds = await deps.repo.cancelSeries(
            client,
            locked.grupo_recorrencia_id,
            input.motivo
          );

          if (cancelledIds.length === 0) {
            throw new AppError({
              status: 422,
              code: "BUSINESS_RULE_VIOLATION",
              message:
                "Nenhuma ocorrência futura ativa foi encontrada nesta série para cancelamento.",
            });
          }

          const reservas = await deps.repo.findByIds(cancelledIds, client);
          return {
            canceladas: reservas.length,
            reservas,
          };
        }

        await deps.repo.cancelSingle(client, id, input.motivo);
        const updated = await deps.repo.findById(id, client);
        return {
          canceladas: 1,
          reservas: updated ? [updated] : [],
        };
      });
    },
  };
}

export const reservasService = createReservasService();
