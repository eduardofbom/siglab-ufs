import type { ApiErrorPayload } from "../types/api";
import {
  mockAnalyticsResumo,
  mockAuditoria,
  mockDemoAccounts,
  mockLaboratorios,
  mockReservas,
  mockUsuarios,
} from "./mockData";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3001/api";
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === "true";

export class ApiClientError extends Error {
  status: number;
  payload: ApiErrorPayload;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.error);
    this.name = "ApiClientError";
    this.status = status;
    this.payload = payload;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem("siglab_access_token");
}

/**
 * Cliente HTTP tipado seguindo docs/CONTRATO_API.md.
 * Quando VITE_USE_MOCKS=true, devolve mocks coerentes com o contrato para
 * Partes 4 e 5 desenvolverem em paralelo ao Backend (Partes 2 e 3).
 */
export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (USE_MOCKS) {
    return handleMockRequest<T>(path);
  }

  const token = getStoredToken();
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json();
  if (!response.ok) {
    throw new ApiClientError(response.status, data as ApiErrorPayload);
  }
  return data as T;
}

async function handleMockRequest<T>(path: string): Promise<T> {
  if (path.startsWith("/auth/demo-accounts")) {
    return { accounts: mockDemoAccounts } as T;
  }
  if (path.startsWith("/laboratorios")) {
    return { data: mockLaboratorios } as T;
  }
  if (path.startsWith("/usuarios")) {
    return { data: mockUsuarios } as T;
  }
  if (path.startsWith("/reservas")) {
    return { data: mockReservas, total: mockReservas.length } as T;
  }
  if (path.startsWith("/auditoria")) {
    return { data: mockAuditoria, total: mockAuditoria.length } as T;
  }
  if (path.startsWith("/analytics/resumo")) {
    return mockAnalyticsResumo as T;
  }
  throw new ApiClientError(501, {
    error: `Mock ainda não implementado para a rota ${path}.`,
    code: "INTERNAL_ERROR",
  });
}
