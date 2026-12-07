import type {
  AnalyticsResumo,
  ApiErrorPayload,
  AuthSessionResponse,
  CancelarReservaResponse,
  DemoAccount,
  DisponibilidadeResponse,
  Laboratorio,
  LogReservaItem,
  PaginatedResponse,
  PerfilUsuario,
  ReservaItem,
  ReservaRecorrenteResponse,
  SimulacaoConflitoResponse,
  SimulacaoImutabilidadeResponse,
  SimulacaoRecorrenciaRollbackResponse,
  StatusReserva,
  TipoEventoLog,
  TipoLaboratorio,
  Usuario,
  XrayMetadataItem,
} from "../types/api";
import {
  mockAnalyticsResumo,
  mockAuditoria,
  mockDemoAccounts,
  mockDisponibilidade,
  mockLaboratorios,
  mockReservas,
  mockUsuarios,
  mockXrayMetadata,
} from "./mockData";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3001/api";
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === "true";

const ACCESS_TOKEN_KEY = "siglab_access_token";
const REFRESH_TOKEN_KEY = "siglab_refresh_token";
const USER_KEY = "siglab_usuario";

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
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getStoredRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getStoredUsuario(): Usuario | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Usuario;
  } catch {
    return null;
  }
}

export function persistSession(session: AuthSessionResponse): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, session.accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, session.refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(session.usuario));
}

export function clearStoredSession(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

let pendingRefreshPromise: Promise<string | null> | null = null;
let onUnauthorizedHandler: (() => void) | null = null;
let onSessionRefreshedHandler: ((usuario: Usuario) => void) | null = null;

export function registerUnauthorizedHandler(handler: () => void): void {
  onUnauthorizedHandler = handler;
}

export function registerSessionRefreshedHandler(
  handler: (usuario: Usuario) => void
): void {
  onSessionRefreshedHandler = handler;
}

function forceLogoutSession(): void {
  clearStoredSession();
  onUnauthorizedHandler?.();
}

async function tryRefreshAccessToken(): Promise<string | null> {
  if (pendingRefreshPromise) {
    return pendingRefreshPromise;
  }

  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) {
    forceLogoutSession();
    return null;
  }

  pendingRefreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        forceLogoutSession();
        return null;
      }

      const session = (await response.json()) as AuthSessionResponse;
      persistSession(session);
      onSessionRefreshedHandler?.(session.usuario);
      return session.accessToken;
    } catch {
      forceLogoutSession();
      return null;
    } finally {
      pendingRefreshPromise = null;
    }
  })();

  return pendingRefreshPromise;
}

function buildQueryString(
  params: Record<string, string | number | boolean | undefined | null>
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const str = search.toString();
  return str ? `?${str}` : "";
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<T> {
  if (USE_MOCKS) {
    return handleMockRequest<T>(path, options);
  }

  const { skipAuthRefresh, ...fetchOptions } = options;
  const isProtectedPath =
    !path.startsWith("/auth/login") &&
    !path.startsWith("/auth/refresh") &&
    !path.startsWith("/auth/demo-accounts");

  const execute = async (token: string | null): Promise<Response> => {
    const headers = new Headers(fetchOptions.headers);
    if (!headers.has("Content-Type") && fetchOptions.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return fetch(`${API_BASE_URL}${path}`, {
      ...fetchOptions,
      headers,
    });
  };

  let response: Response;
  try {
    response = await execute(getStoredToken());
  } catch {
    throw new ApiClientError(0, {
      error:
        "Não foi possível conectar ao servidor da API. Verifique se o backend está rodando.",
      code: "INTERNAL_ERROR",
    });
  }

  if (response.status === 401 && !skipAuthRefresh && isProtectedPath) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      try {
        response = await execute(newToken);
      } catch {
        throw new ApiClientError(0, {
          error:
            "Não foi possível reconectar ao servidor após renovar a sessão.",
          code: "INTERNAL_ERROR",
        });
      }
      if (response.status === 401) {
        forceLogoutSession();
      }
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = {
      error: `Erro HTTP ${response.status} ao comunicar com o servidor.`,
      code: "INTERNAL_ERROR",
    };
  }

  if (!response.ok) {
    throw new ApiClientError(response.status, data as ApiErrorPayload);
  }

  return data as T;
}

async function handleMockRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const defaultPagination = (total: number) => ({
    page: 1,
    pageSize: 20,
    totalItems: total,
    totalPages: total === 0 ? 0 : Math.ceil(total / 20),
  });

  if (path.startsWith("/auth/demo-accounts")) {
    return { accounts: mockDemoAccounts } as T;
  }
  if (path.startsWith("/auth/login") || path.startsWith("/auth/refresh")) {
    let email = "tecnico@siglab.ufs.br";
    if (typeof options.body === "string") {
      try {
        const parsed = JSON.parse(options.body) as { email?: string };
        if (parsed.email) email = parsed.email;
      } catch {
        // usa padrão
      }
    }
    const found =
      mockUsuarios.find((u) => u.email === email) ?? mockUsuarios[0];
    return {
      accessToken: "mock-access-token",
      refreshToken: "mock-refresh-token",
      usuario: found,
    } as T;
  }
  if (path.startsWith("/auth/me")) {
    return (getStoredUsuario() ?? mockUsuarios[0]) as T;
  }
  if (path.startsWith("/auth/logout")) {
    return undefined as T;
  }
  if (path.startsWith("/laboratorios")) {
    return {
      data: mockLaboratorios,
      pagination: defaultPagination(mockLaboratorios.length),
    } as T;
  }
  if (path.startsWith("/usuarios")) {
    return {
      data: mockUsuarios,
      pagination: defaultPagination(mockUsuarios.length),
    } as T;
  }
  if (path.startsWith("/reservas/disponibilidade")) {
    return mockDisponibilidade as T;
  }
  if (/^\/reservas\/\d+\/auditoria/.test(path)) {
    return { data: mockAuditoria } as T;
  }
  if (path.startsWith("/reservas")) {
    return {
      data: mockReservas,
      pagination: defaultPagination(mockReservas.length),
    } as T;
  }
  if (path.startsWith("/auditoria")) {
    return {
      data: mockAuditoria,
      pagination: defaultPagination(mockAuditoria.length),
    } as T;
  }
  if (path.startsWith("/analytics/resumo")) {
    return mockAnalyticsResumo as T;
  }
  if (path.startsWith("/postgres-xray/metadata")) {
    return { items: mockXrayMetadata } as T;
  }
  if (path.startsWith("/postgres-xray/simular-conflito")) {
    return {
      bloqueadoPeloPostgres: true,
      sqlExecutado:
        "INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade) VALUES (1, 1, tstzrange('2026-12-07T08:00:00-03:00', '2026-12-07T10:00:00-03:00', '[)'), '[MOCK]');",
      pgCode: "23P01",
      constraint: "excl_conflito_horario",
      mensagemPostgres:
        'conflicting key value violates exclusion constraint "excl_conflito_horario"',
      detail: "Modo mock ativo.",
      reservaBaseId: 1,
      registrosAlterados: 0,
    } as T;
  }
  if (path.startsWith("/postgres-xray/simular-imutabilidade-log")) {
    return {
      bloqueadoPeloPostgres: true,
      sqlExecutado: "DELETE FROM public.log_reservas WHERE id = 1;",
      pgCode: "P0001",
      trigger: "trg_bloquear_alteracao_log_reservas",
      mensagemPostgres:
        "A tabela log_reservas é imutável (append-only): operações de DELETE são proibidas.",
      registrosAlterados: 0,
    } as T;
  }
  if (path.startsWith("/postgres-xray/simular-recorrencia-rollback")) {
    return {
      bloqueadoPeloPostgres: true,
      sqlExecutado: "SELECT * FROM public.fn_criar_reserva_recorrente(..., 4);",
      pgCode: "23P01",
      constraint: "excl_conflito_horario",
      semanasSolicitadas: 4,
      semanaConflitante: 3,
      mensagemPostgres:
        "Conflito de horário na semana 3 de 4. Nenhuma reserva da série foi salva (rollback atômico).",
      detail: "Modo mock ativo.",
      reservasPersistidas: 0,
    } as T;
  }
  throw new ApiClientError(501, {
    error: `Mock ainda não implementado para a rota ${path}.`,
    code: "INTERNAL_ERROR",
  });
}

// ============================================================================
// Clientes Tipados por Domínio
// ============================================================================

export const authApi = {
  getDemoAccounts() {
    return apiRequest<{ accounts: DemoAccount[] }>("/auth/demo-accounts", {
      skipAuthRefresh: true,
    });
  },
  login(email: string, password: string) {
    return apiRequest<AuthSessionResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
      skipAuthRefresh: true,
    });
  },
  refresh(refreshToken: string) {
    return apiRequest<AuthSessionResponse>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
      skipAuthRefresh: true,
    });
  },
  me() {
    return apiRequest<Usuario>("/auth/me");
  },
  logout() {
    return apiRequest<void>("/auth/logout", {
      method: "POST",
      skipAuthRefresh: true,
    });
  },
};

export const laboratoriosApi = {
  list(params: {
    ativo?: boolean;
    tipo?: TipoLaboratorio;
    page?: number;
    pageSize?: number;
  } = {}) {
    return apiRequest<PaginatedResponse<Laboratorio>>(
      `/laboratorios${buildQueryString(params)}`
    );
  },
  getById(id: number) {
    return apiRequest<Laboratorio>(`/laboratorios/${id}`);
  },
  create(payload: {
    nome: string;
    capacidade: number;
    tipo: TipoLaboratorio;
    ativo?: boolean;
  }) {
    return apiRequest<Laboratorio>("/laboratorios", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  update(
    id: number,
    payload: Partial<{
      nome: string;
      capacidade: number;
      tipo: TipoLaboratorio;
      ativo: boolean;
    }>
  ) {
    return apiRequest<Laboratorio>(`/laboratorios/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};

export const usuariosApi = {
  list(params: {
    perfil?: PerfilUsuario;
    ativo?: boolean;
    busca?: string;
    page?: number;
    pageSize?: number;
  } = {}) {
    return apiRequest<PaginatedResponse<Usuario>>(
      `/usuarios${buildQueryString(params)}`
    );
  },
  create(payload: {
    nome: string;
    matricula: string;
    email: string;
    perfil: PerfilUsuario;
    senhaInicial: string;
  }) {
    return apiRequest<Usuario>("/usuarios", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  update(
    id: number,
    payload: Partial<{
      nome: string;
      matricula: string;
      email: string;
      perfil: PerfilUsuario;
      ativo: boolean;
    }>
  ) {
    return apiRequest<Usuario>(`/usuarios/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};

export const reservasApi = {
  list(params: {
    laboratorio_id?: number;
    usuario_id?: number;
    status?: StatusReserva;
    de?: string;
    ate?: string;
    incluir_canceladas?: boolean;
    grupo_recorrencia_id?: string;
    busca?: string;
    page?: number;
    pageSize?: number;
  } = {}) {
    return apiRequest<PaginatedResponse<ReservaItem>>(
      `/reservas${buildQueryString(params)}`
    );
  },
  getById(id: number) {
    return apiRequest<ReservaItem>(`/reservas/${id}`);
  },
  disponibilidade(inicio: string, fim: string) {
    return apiRequest<DisponibilidadeResponse>(
      `/reservas/disponibilidade${buildQueryString({ inicio, fim })}`
    );
  },
  create(payload: {
    laboratorio_id: number;
    usuario_id?: number;
    inicio: string;
    fim: string;
    finalidade: string;
  }) {
    return apiRequest<ReservaItem>("/reservas", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  createRecorrente(payload: {
    laboratorio_id: number;
    usuario_id?: number;
    inicio: string;
    fim: string;
    finalidade: string;
    semanas: number;
  }) {
    return apiRequest<ReservaRecorrenteResponse>("/reservas/recorrentes", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  approve(id: number) {
    return apiRequest<ReservaItem>(`/reservas/${id}/aprovar`, {
      method: "PATCH",
    });
  },
  reschedule(
    id: number,
    payload: {
      laboratorio_id: number;
      inicio: string;
      fim: string;
      motivo?: string;
    }
  ) {
    return apiRequest<ReservaItem>(`/reservas/${id}/reagendar`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  cancel(id: number, payload: { motivo: string; cancelar_serie: boolean }) {
    return apiRequest<CancelarReservaResponse>(`/reservas/${id}/cancelar`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  getAuditoria(id: number) {
    return apiRequest<{ data: LogReservaItem[] }>(`/reservas/${id}/auditoria`);
  },
};

export const auditoriaApi = {
  list(params: {
    reserva_id?: number;
    laboratorio_id?: number;
    alterado_por?: number;
    acao?: TipoEventoLog;
    de?: string;
    ate?: string;
    page?: number;
    pageSize?: number;
  } = {}) {
    return apiRequest<PaginatedResponse<LogReservaItem>>(
      `/auditoria${buildQueryString(params)}`
    );
  },
};

export const analyticsApi = {
  resumo() {
    return apiRequest<AnalyticsResumo>("/analytics/resumo");
  },
};

export const xrayApi = {
  metadata() {
    return apiRequest<{ items: XrayMetadataItem[] }>("/postgres-xray/metadata");
  },
  simularConflito(reservaId?: number) {
    return apiRequest<SimulacaoConflitoResponse>("/postgres-xray/simular-conflito", {
      method: "POST",
      body: JSON.stringify(reservaId ? { reserva_id: reservaId } : {}),
    });
  },
  simularImutabilidadeLog() {
    return apiRequest<SimulacaoImutabilidadeResponse>(
      "/postgres-xray/simular-imutabilidade-log",
      { method: "POST" }
    );
  },
  simularRecorrenciaRollback() {
    return apiRequest<SimulacaoRecorrenciaRollbackResponse>(
      "/postgres-xray/simular-recorrencia-rollback",
      { method: "POST" }
    );
  },
};
