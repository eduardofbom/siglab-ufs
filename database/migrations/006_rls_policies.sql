-- ============================================================================
-- Migration 006: Segurança em Nível de Linha (Row Level Security — RLS)
-- Projeto: SIGLab-UFS (Supabase)
-- ============================================================================

-- Helpers SECURITY DEFINER para evitar recursão infinita em políticas de RLS
CREATE OR REPLACE FUNCTION public.fn_usuario_perfil_atual()
RETURNS public.perfil_usuario
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT perfil
    FROM public.usuarios
    WHERE auth_user_id = auth.uid()
      AND ativo = TRUE
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.fn_usuario_id_atual()
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT id
    FROM public.usuarios
    WHERE auth_user_id = auth.uid()
      AND ativo = TRUE
    LIMIT 1;
$$;

-- Ativa RLS nas 4 tabelas principais
ALTER TABLE public.laboratorios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_reservas ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Políticas: public.laboratorios
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "laboratorios_select_authenticated" ON public.laboratorios;
CREATE POLICY "laboratorios_select_authenticated"
    ON public.laboratorios
    FOR SELECT
    TO authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "laboratorios_insert_tecnico" ON public.laboratorios;
CREATE POLICY "laboratorios_insert_tecnico"
    ON public.laboratorios
    FOR INSERT
    TO authenticated
    WITH CHECK (public.fn_usuario_perfil_atual() = 'tecnico');

DROP POLICY IF EXISTS "laboratorios_update_tecnico" ON public.laboratorios;
CREATE POLICY "laboratorios_update_tecnico"
    ON public.laboratorios
    FOR UPDATE
    TO authenticated
    USING (public.fn_usuario_perfil_atual() = 'tecnico')
    WITH CHECK (public.fn_usuario_perfil_atual() = 'tecnico');

-- ----------------------------------------------------------------------------
-- Políticas: public.usuarios
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "usuarios_select_authenticated" ON public.usuarios;
CREATE POLICY "usuarios_select_authenticated"
    ON public.usuarios
    FOR SELECT
    TO authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "usuarios_insert_tecnico" ON public.usuarios;
CREATE POLICY "usuarios_insert_tecnico"
    ON public.usuarios
    FOR INSERT
    TO authenticated
    WITH CHECK (public.fn_usuario_perfil_atual() = 'tecnico');

DROP POLICY IF EXISTS "usuarios_update_tecnico" ON public.usuarios;
CREATE POLICY "usuarios_update_tecnico"
    ON public.usuarios
    FOR UPDATE
    TO authenticated
    USING (public.fn_usuario_perfil_atual() = 'tecnico')
    WITH CHECK (public.fn_usuario_perfil_atual() = 'tecnico');

-- ----------------------------------------------------------------------------
-- Políticas: public.reservas
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "reservas_select_authenticated" ON public.reservas;
CREATE POLICY "reservas_select_authenticated"
    ON public.reservas
    FOR SELECT
    TO authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "reservas_insert_propria_ou_tecnico" ON public.reservas;
CREATE POLICY "reservas_insert_propria_ou_tecnico"
    ON public.reservas
    FOR INSERT
    TO authenticated
    WITH CHECK (
        usuario_id = public.fn_usuario_id_atual()
        OR public.fn_usuario_perfil_atual() = 'tecnico'
    );

DROP POLICY IF EXISTS "reservas_update_dono_tecnico_ou_aprovacao_professor" ON public.reservas;
CREATE POLICY "reservas_update_dono_tecnico_ou_aprovacao_professor"
    ON public.reservas
    FOR UPDATE
    TO authenticated
    USING (
        usuario_id = public.fn_usuario_id_atual()
        OR public.fn_usuario_perfil_atual() = 'tecnico'
        OR (public.fn_usuario_perfil_atual() = 'professor' AND status = 'pendente')
    )
    WITH CHECK (
        usuario_id = public.fn_usuario_id_atual()
        OR public.fn_usuario_perfil_atual() = 'tecnico'
        OR public.fn_usuario_perfil_atual() = 'professor'
    );

-- ----------------------------------------------------------------------------
-- Políticas: public.log_reservas (somente leitura para usuários; escrita apenas via trigger)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "log_reservas_select_authenticated" ON public.log_reservas;
CREATE POLICY "log_reservas_select_authenticated"
    ON public.log_reservas
    FOR SELECT
    TO authenticated
    USING (TRUE);
