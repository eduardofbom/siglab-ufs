import type { PoolClient } from "pg";
import { describe, expect, it, vi } from "vitest";
import type { reservasRepository } from "../../src/repositories/reservas.repository";
import { createReservasService } from "../../src/services/reservas.service";
import type { AuthenticatedUsuario, ReservaItem } from "../../src/types/api";

const tecnico: AuthenticatedUsuario = {
  id: 1,
  auth_user_id: "uid-tec",
  nome: "Carlos Técnico",
  matricula: "TEC01",
  email: "tecnico@siglab.ufs.br",
  perfil: "tecnico",
  ativo: true,
  criado_em: "2026-12-01T10:00:00.000Z",
};

const professor: AuthenticatedUsuario = {
  id: 2,
  auth_user_id: "uid-prof",
  nome: "Profa. Ana",
  matricula: "SIAPE01",
  email: "professor@siglab.ufs.br",
  perfil: "professor",
  ativo: true,
  criado_em: "2026-12-01T10:00:00.000Z",
};

const monitor: AuthenticatedUsuario = {
  id: 3,
  auth_user_id: "uid-mon",
  nome: "Lucas Monitor",
  matricula: "2023001",
  email: "monitor@siglab.ufs.br",
  perfil: "monitor",
  ativo: true,
  criado_em: "2026-12-01T10:00:00.000Z",
};

const sampleReserva: ReservaItem = {
  id: 42,
  laboratorio_id: 1,
  laboratorio_nome: "D1",
  laboratorio_tipo: "informatica",
  usuario_id: 3,
  usuario_nome: "Lucas Monitor",
  usuario_perfil: "monitor",
  grupo_recorrencia_id: "11111111-1111-4111-8111-111111111111",
  inicio: "2027-04-05T10:00:00.000Z",
  fim: "2027-04-05T12:00:00.000Z",
  duracao_minutos: 120,
  finalidade: "Monitoria",
  status: "confirmada",
  motivo_cancelamento: null,
  criado_em: "2026-12-01T10:00:00.000Z",
  atualizado_em: "2026-12-01T10:00:00.000Z",
};

function makeMockRepo(overrides: Partial<typeof reservasRepository> = {}) {
  return {
    findAll: vi.fn(),
    findById: vi.fn().mockResolvedValue(sampleReserva),
    findByIds: vi.fn().mockResolvedValue([sampleReserva]),
    checkAvailability: vi.fn(),
    insertPontual: vi.fn().mockResolvedValue(42),
    insertRecorrente: vi.fn().mockResolvedValue({
      grupoRecorrenciaId: "11111111-1111-4111-8111-111111111111",
      ids: [42, 43],
    }),
    lockByIdForUpdate: vi.fn().mockResolvedValue({
      id: 42,
      usuario_id: 3,
      status: "confirmada",
      grupo_recorrencia_id: "11111111-1111-4111-8111-111111111111",
    }),
    approve: vi.fn().mockResolvedValue(undefined),
    reschedule: vi.fn().mockResolvedValue(undefined),
    cancelSingle: vi.fn().mockResolvedValue(undefined),
    findDistinctActiveSeriesOwners: vi.fn().mockResolvedValue([3]),
    cancelSeries: vi.fn().mockResolvedValue([42]),
    ...overrides,
  } as unknown as typeof reservasRepository;
}

describe("reservasService (IDOR, ownership, locks FOR UPDATE e transições de status)", () => {
  it("bloqueia professor/monitor tentando criar reserva em nome de terceiro (403) e permite técnico", async () => {
    const repo = makeMockRepo();
    const service = createReservasService({
      repo,
      runWithUserContext: async (_uid, fn) => fn({} as PoolClient),
    });

    const payload = {
      laboratorio_id: 1,
      usuario_id: 2,
      inicio: "2027-04-05T10:00:00-03:00",
      fim: "2027-04-05T12:00:00-03:00",
      finalidade: "Aula de teste",
    };

    await expect(service.create(payload, monitor)).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });

    await expect(
      service.createRecorrente({ ...payload, usuario_id: 3, semanas: 3 }, professor)
    ).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });

    await service.create(payload, tecnico);
    expect(repo.insertPontual).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ usuario_id: 2 })
    );
  });

  it("bloqueia monitor tentando aprovar (403) e usa lock FOR UPDATE na aprovação", async () => {
    const repo = makeMockRepo({
      lockByIdForUpdate: vi.fn().mockResolvedValue({
        id: 42,
        usuario_id: 3,
        status: "pendente",
        grupo_recorrencia_id: null,
      }),
    });
    const service = createReservasService({
      repo,
      runWithUserContext: async (_uid, fn) => fn({} as PoolClient),
    });

    await expect(service.approve(42, monitor)).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });

    await service.approve(42, professor);
    expect(repo.lockByIdForUpdate).toHaveBeenCalledWith(expect.anything(), 42);
    expect(repo.approve).toHaveBeenCalledWith(expect.anything(), 42);
  });

  it("impede terceiros (IDOR) de reagendar ou cancelar reserva de outro usuário (403)", async () => {
    const repo = makeMockRepo();
    const service = createReservasService({
      repo,
      runWithUserContext: async (_uid, fn) => fn({} as PoolClient),
    });

    await expect(
      service.reschedule(
        42,
        {
          laboratorio_id: 2,
          inicio: "2027-04-06T10:00:00-03:00",
          fim: "2027-04-06T12:00:00-03:00",
        },
        professor
      )
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });

    await expect(
      service.cancel(42, { motivo: "Tentativa indevida", cancelar_serie: false }, professor)
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });

  it("monitor reagendando confirmada reverte status para pendente; técnico preserva status sem sobrescrever", async () => {
    const repo = makeMockRepo();
    const service = createReservasService({
      repo,
      runWithUserContext: async (_uid, fn) => fn({} as PoolClient),
    });

    await service.reschedule(
      42,
      {
        laboratorio_id: 2,
        inicio: "2027-04-06T10:00:00-03:00",
        fim: "2027-04-06T12:00:00-03:00",
        motivo: "Mudança do monitor",
      },
      monitor
    );
    expect(repo.reschedule).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ status: "pendente" })
    );

    await service.reschedule(
      42,
      {
        laboratorio_id: 2,
        inicio: "2027-04-06T14:00:00-03:00",
        fim: "2027-04-06T16:00:00-03:00",
      },
      tecnico
    );
    expect(repo.reschedule).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ status: undefined })
    );
  });

  it("bloqueia cancelar_serie se a série contiver ocorrência de outro usuário (403)", async () => {
    const repo = makeMockRepo({
      findDistinctActiveSeriesOwners: vi.fn().mockResolvedValue([3, 2]),
    });
    const service = createReservasService({
      repo,
      runWithUserContext: async (_uid, fn) => fn({} as PoolClient),
    });

    await expect(
      service.cancel(
        42,
        { motivo: "Cancelar série", cancelar_serie: true },
        monitor
      )
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });
});
