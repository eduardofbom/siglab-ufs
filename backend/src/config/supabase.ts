import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getEnv } from "./env";

let verifierClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

const clientOptions = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
};

/**
 * Cria um cliente isolado por requisição para operações stateful de sessão
 * (`signInWithPassword` e `refreshSession`), evitando compartilhamento de
 * `memoryStorage` e `refreshingDeferred` no GoTrueClient entre usuários concorrentes.
 */
export function createSupabaseAnonClient(): SupabaseClient {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getEnv();
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, clientOptions);
}

/**
 * Cliente singleton somente para verificação stateless de JWT explícito (`auth.getUser(token)`).
 */
export function getSupabaseVerifierClient(): SupabaseClient {
  if (!verifierClient) {
    const { SUPABASE_URL, SUPABASE_ANON_KEY } = getEnv();
    verifierClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, clientOptions);
  }
  return verifierClient;
}

/**
 * Cliente singleton administrativo (`service_role`) para operações explícitas `auth.admin.*`.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  if (!adminClient) {
    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = getEnv();
    adminClient = createClient(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY,
      clientOptions
    );
  }
  return adminClient;
}
