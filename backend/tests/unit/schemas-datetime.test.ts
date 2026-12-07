import { describe, expect, it } from "vitest";
import { createLaboratorioSchema } from "../../src/schemas/laboratorios.schemas";
import {
  createRecorrenteSchema,
  createReservaSchema,
  listReservasQuerySchema,
} from "../../src/schemas/reservas.schemas";
import { validateReservationPeriod } from "../../src/utils/datetime";

describe("Validação de janela temporal UFS (America/Maceio) e Schemas Zod", () => {
  it("aceita segunda a sábado entre 07:00 e 22:15 com duração entre 45min e 3h", () => {
    // 2027-03-08 é segunda-feira; 2027-03-13 é sábado
    expect(
      validateReservationPeriod(
        "2027-03-08T07:00:00-03:00",
        "2027-03-08T07:45:00-03:00",
        { requireFuture: true }
      ).valid
    ).toBe(true);

    expect(
      validateReservationPeriod(
        "2027-03-13T19:15:00-03:00",
        "2027-03-13T22:15:00-03:00",
        { requireFuture: true }
      ).valid
    ).toBe(true);
  });

  it("rejeita domingo, horário fora de 07:00–22:15, duração < 45min, > 3h e passado", () => {
    // 2027-03-07 é domingo
    const sunday = validateReservationPeriod(
      "2027-03-07T10:00:00-03:00",
      "2027-03-07T12:00:00-03:00"
    );
    expect(sunday.valid).toBe(false);
    expect(sunday.message).toContain("segunda a sábado");

    const tooEarly = validateReservationPeriod(
      "2027-03-08T06:45:00-03:00",
      "2027-03-08T08:00:00-03:00"
    );
    expect(tooEarly.valid).toBe(false);

    const tooLate = validateReservationPeriod(
      "2027-03-08T21:00:00-03:00",
      "2027-03-08T22:30:00-03:00"
    );
    expect(tooLate.valid).toBe(false);

    const tooShort = validateReservationPeriod(
      "2027-03-08T08:00:00-03:00",
      "2027-03-08T08:30:00-03:00"
    );
    expect(tooShort.valid).toBe(false);

    const tooLong = validateReservationPeriod(
      "2027-03-08T08:00:00-03:00",
      "2027-03-08T11:15:00-03:00"
    );
    expect(tooLong.valid).toBe(false);

    const inPast = validateReservationPeriod(
      "2020-03-09T10:00:00-03:00",
      "2020-03-09T12:00:00-03:00",
      { requireFuture: true }
    );
    expect(inPast.valid).toBe(false);

    // Rejeita rollover silencioso de calendário (ex.: 31 de fevereiro) e fração além de 22:15:00.000
    const rollover = validateReservationPeriod(
      "2027-02-31T10:00:00-03:00",
      "2027-02-31T12:00:00-03:00"
    );
    expect(rollover.valid).toBe(false);

    const fractionalOver = validateReservationPeriod(
      "2027-03-08T20:15:00-03:00",
      "2027-03-08T22:15:00.500-03:00"
    );
    expect(fractionalOver.valid).toBe(false);
  });

  it("valida createLaboratorioSchema corretamente", () => {
    expect(
      createLaboratorioSchema.safeParse({
        nome: "D4",
        capacidade: 0,
        tipo: "informatica",
      }).success
    ).toBe(false);

    const ok = createLaboratorioSchema.safeParse({
      nome: "D4",
      capacidade: 25,
      tipo: "informatica",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.ativo).toBe(true);
    }
  });

  it("valida createReservaSchema e createRecorrenteSchema (2 a 16 semanas)", () => {
    const validPontual = createReservaSchema.safeParse({
      laboratorio_id: 1,
      inicio: "2027-03-08T14:00:00-03:00",
      fim: "2027-03-08T16:00:00-03:00",
      finalidade: "Aula de Engenharia de Dados",
    });
    expect(validPontual.success).toBe(true);

    const invalidWeeks = createRecorrenteSchema.safeParse({
      laboratorio_id: 1,
      inicio: "2027-03-08T14:00:00-03:00",
      fim: "2027-03-08T16:00:00-03:00",
      finalidade: "Aula de Engenharia de Dados",
      semanas: 17,
    });
    expect(invalidWeeks.success).toBe(false);
  });

  it("aplica limite dinâmico de pageSize em listReservasQuerySchema (200 sem janela, 500 com janela)", () => {
    expect(listReservasQuerySchema.safeParse({ pageSize: 250 }).success).toBe(false);
    expect(
      listReservasQuerySchema.safeParse({
        pageSize: 300,
        de: "2027-03-01T00:00:00-03:00",
        ate: "2027-03-08T00:00:00-03:00",
      }).success
    ).toBe(true);
  });
});
