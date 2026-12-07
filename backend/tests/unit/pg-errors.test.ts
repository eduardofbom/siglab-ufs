import { describe, expect, it } from "vitest";
import { translatePgError } from "../../src/utils/pg-errors";

describe("translatePgError", () => {
  it("traduz 23P01 (conflito EXCLUDE) para HTTP 409 RESERVATION_CONFLICT", () => {
    const res = translatePgError({
      code: "23P01",
      constraint: "excl_conflito_horario",
      message: 'conflicting key value violates exclusion constraint "excl_conflito_horario"',
      detail: "Key (laboratorio_id, periodo)=(1, ...) conflicts",
    });

    expect(res).not.toBeNull();
    expect(res?.status).toBe(409);
    expect(res?.payload.code).toBe("RESERVATION_CONFLICT");
    expect(res?.payload.pgCode).toBe("23P01");
    expect(res?.payload.constraint).toBe("excl_conflito_horario");
    expect(res?.payload.detail).toContain("conflicts");
  });

  it("preserva mensagem detalhada de semana conflitante em recorrência (23P01)", () => {
    const msg =
      "Conflito de horário na semana 3 de 4 (21/12/2026 10:00 às 12:00). Nenhuma reserva da série foi salva (rollback atômico).";
    const res = translatePgError({
      code: "23P01",
      constraint: "excl_conflito_horario",
      message: msg,
    });

    expect(res?.status).toBe(409);
    expect(res?.payload.error).toBe(msg);
  });

  it("traduz 23505 para 409 DUPLICATE_RESOURCE com mensagem específica por constraint", () => {
    const labDup = translatePgError({
      code: "23505",
      constraint: "laboratorios_nome_key",
    });
    expect(labDup?.status).toBe(409);
    expect(labDup?.payload.code).toBe("DUPLICATE_RESOURCE");
    expect(labDup?.payload.error).toContain("laboratório");

    const matDup = translatePgError({
      code: "23505",
      constraint: "usuarios_matricula_key",
    });
    expect(matDup?.payload.error).toContain("matrícula");
  });

  it("traduz 23514 para 400 CHECK_VIOLATION", () => {
    const res = translatePgError({
      code: "23514",
      constraint: "chk_janela_funcionamento_ufs",
    });
    expect(res?.status).toBe(400);
    expect(res?.payload.code).toBe("CHECK_VIOLATION");
    expect(res?.payload.error).toContain("07:00 às 22:15");
  });

  it("traduz P0001 para 422 BUSINESS_RULE_VIOLATION mantendo mensagem da trigger", () => {
    const res = translatePgError({
      code: "P0001",
      message: 'O laboratório "Hardware" está inativo ou em manutenção.',
    });
    expect(res?.status).toBe(422);
    expect(res?.payload.code).toBe("BUSINESS_RULE_VIOLATION");
    expect(res?.payload.error).toContain("Hardware");
  });

  it("traduz 42501 para 403 FORBIDDEN, 22008 para 400 VALIDATION_ERROR e retorna null para erros genéricos", () => {
    const rls = translatePgError({ code: "42501" });
    expect(rls?.status).toBe(403);
    expect(rls?.payload.code).toBe("FORBIDDEN");

    const invalidDate = translatePgError({ code: "22008" });
    expect(invalidDate?.status).toBe(400);
    expect(invalidDate?.payload.code).toBe("VALIDATION_ERROR");

    expect(translatePgError(new Error("Erro comum"))).toBeNull();
    expect(translatePgError(null)).toBeNull();
  });
});
