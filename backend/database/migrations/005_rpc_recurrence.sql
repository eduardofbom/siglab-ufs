-- ============================================================================
-- Migration 005: Funções PL/pgSQL Transacionais (Recorrência, Série e Disponibilidade)
-- Projeto: SIGLab-UFS
-- ============================================================================

-- 1. Criação Atômica de Reservas Recorrentes Semanais (2 a 16 semanas — semestre UFS)
-- Se QUALQUER semana violar a constraint EXCLUDE (23P01), toda a transação sofre ROLLBACK.
CREATE OR REPLACE FUNCTION public.fn_criar_reserva_recorrente(
    p_laboratorio_id INTEGER,
    p_usuario_id INTEGER,
    p_inicio TIMESTAMPTZ,
    p_fim TIMESTAMPTZ,
    p_finalidade VARCHAR(200),
    p_semanas INTEGER
)
RETURNS SETOF public.reservas
LANGUAGE plpgsql
AS $$
DECLARE
    v_grupo_id UUID := gen_random_uuid();
    v_i INTEGER;
    v_inicio_i TIMESTAMPTZ;
    v_fim_i TIMESTAMPTZ;
    v_reserva public.reservas;
BEGIN
    IF p_semanas IS NULL OR p_semanas < 2 OR p_semanas > 16 THEN
        RAISE EXCEPTION 'A recorrência semanal deve ter entre 2 e 16 semanas.'
            USING ERRCODE = 'P0001';
    END IF;

    FOR v_i IN 0 .. (p_semanas - 1) LOOP
        -- Soma semanas preservando o horário civil local de Sergipe (America/Maceio)
        v_inicio_i := ((p_inicio AT TIME ZONE 'America/Maceio') + (v_i * INTERVAL '7 days')) AT TIME ZONE 'America/Maceio';
        v_fim_i := ((p_fim AT TIME ZONE 'America/Maceio') + (v_i * INTERVAL '7 days')) AT TIME ZONE 'America/Maceio';

        BEGIN
            INSERT INTO public.reservas (
                laboratorio_id,
                usuario_id,
                grupo_recorrencia_id,
                periodo,
                finalidade
            ) VALUES (
                p_laboratorio_id,
                p_usuario_id,
                v_grupo_id,
                tstzrange(v_inicio_i, v_fim_i, '[)'),
                p_finalidade
            )
            RETURNING * INTO v_reserva;

            RETURN NEXT v_reserva;
        EXCEPTION
            WHEN exclusion_violation THEN
                RAISE EXCEPTION USING
                    ERRCODE = '23P01',
                    CONSTRAINT = 'excl_conflito_horario',
                    MESSAGE = format(
                        'Conflito de horário na semana %s de %s (%s às %s). Nenhuma reserva da série foi salva (rollback atômico).',
                        v_i + 1,
                        p_semanas,
                        to_char(v_inicio_i AT TIME ZONE 'America/Maceio', 'DD/MM/YYYY HH24:MI'),
                        to_char(v_fim_i AT TIME ZONE 'America/Maceio', 'HH24:MI')
                    ),
                    DETAIL = SQLERRM;
        END;
    END LOOP;

    RETURN;
END;
$$;

-- 2. Cancelamento Atômico de Série Futura (todas as ocorrências futuras ativas do grupo)
CREATE OR REPLACE FUNCTION public.fn_cancelar_serie_reservas(
    p_grupo_recorrencia_id UUID,
    p_motivo TEXT
)
RETURNS SETOF public.reservas
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_grupo_recorrencia_id IS NULL THEN
        RAISE EXCEPTION 'grupo_recorrencia_id é obrigatório para cancelamento em série.'
            USING ERRCODE = 'P0001';
    END IF;

    IF p_motivo IS NULL OR length(trim(p_motivo)) < 3 THEN
        RAISE EXCEPTION 'Motivo de cancelamento obrigatório (mínimo 3 caracteres).'
            USING ERRCODE = 'P0001';
    END IF;

    RETURN QUERY
    UPDATE public.reservas
    SET
        status = 'cancelada',
        motivo_cancelamento = trim(p_motivo)
    WHERE grupo_recorrencia_id = p_grupo_recorrencia_id
      AND status <> 'cancelada'
      AND lower(periodo) > NOW()
    RETURNING *;
END;
$$;

-- 3. Consulta Rápida de Disponibilidade usando operador de sobreposição && em TSTZRANGE
CREATE OR REPLACE FUNCTION public.fn_verificar_disponibilidade(
    p_inicio TIMESTAMPTZ,
    p_fim TIMESTAMPTZ
)
RETURNS TABLE (
    id INTEGER,
    nome VARCHAR(50),
    tipo public.tipo_laboratorio,
    capacidade INTEGER,
    ativo BOOLEAN,
    disponivel BOOLEAN,
    motivo TEXT
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_janela TSTZRANGE;
BEGIN
    IF p_inicio IS NULL OR p_fim IS NULL OR p_inicio >= p_fim THEN
        RAISE EXCEPTION 'Janela de consulta inválida: início deve ser anterior ao fim.'
            USING ERRCODE = 'P0001';
    END IF;

    v_janela := tstzrange(p_inicio, p_fim, '[)');

    RETURN QUERY
    SELECT
        l.id,
        l.nome,
        l.tipo,
        l.capacidade,
        l.ativo,
        (l.ativo AND conflito.id IS NULL) AS disponivel,
        CASE
            WHEN NOT l.ativo THEN 'Laboratório em manutenção'
            WHEN conflito.id IS NOT NULL THEN format(
                'Conflito com reserva #%s (%s–%s)',
                conflito.id,
                to_char(lower(conflito.periodo) AT TIME ZONE 'America/Maceio', 'HH24:MI'),
                to_char(upper(conflito.periodo) AT TIME ZONE 'America/Maceio', 'HH24:MI')
            )
            ELSE NULL
        END AS motivo
    FROM public.laboratorios l
    LEFT JOIN LATERAL (
        SELECT r.id, r.periodo
        FROM public.reservas r
        WHERE r.laboratorio_id = l.id
          AND r.status <> 'cancelada'
          AND r.periodo && v_janela
        ORDER BY lower(r.periodo)
        LIMIT 1
    ) conflito ON TRUE
    ORDER BY l.nome;
END;
$$;
