-- ============================================================================
-- Migration 002: Tabelas Principais, Constraints CHECK e Constraint EXCLUDE
-- Projeto: SIGLab-UFS
-- ============================================================================

-- 1. Tabela de Laboratórios (CRUD completo; inicia com D1, D2, D3 e Hardware)
CREATE TABLE IF NOT EXISTS public.laboratorios (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(50) NOT NULL UNIQUE,
    capacidade INTEGER NOT NULL,
    tipo public.tipo_laboratorio NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_laboratorio_nome_valido
        CHECK (length(trim(nome)) >= 2),
    CONSTRAINT chk_laboratorio_capacidade_valida
        CHECK (capacidade > 0 AND capacidade <= 200)
);

COMMENT ON TABLE public.laboratorios IS 'Laboratórios acadêmicos da UFS disponíveis para reserva (D1, D2, D3, Hardware e novos cadastros).';

-- 2. Tabela de Usuários (integrada ao Supabase Auth via auth_user_id)
CREATE TABLE IF NOT EXISTS public.usuarios (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    auth_user_id UUID UNIQUE,
    nome VARCHAR(100) NOT NULL,
    matricula VARCHAR(20) NOT NULL UNIQUE,
    email VARCHAR(120) NOT NULL UNIQUE,
    perfil public.perfil_usuario NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_usuario_nome_valido
        CHECK (length(trim(nome)) >= 2),
    CONSTRAINT chk_usuario_matricula_valida
        CHECK (length(trim(matricula)) >= 3),
    CONSTRAINT chk_usuario_email_valido
        CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

COMMENT ON TABLE public.usuarios IS 'Professores, técnicos e monitores autorizados a operar o SIGLab-UFS.';

-- 3. Tabela de Reservas (Núcleo temporal com bloqueio transacional EXCLUDE)
CREATE TABLE IF NOT EXISTS public.reservas (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    laboratorio_id INTEGER NOT NULL REFERENCES public.laboratorios(id) ON DELETE RESTRICT,
    usuario_id INTEGER NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
    grupo_recorrencia_id UUID,
    periodo TSTZRANGE NOT NULL,
    finalidade VARCHAR(200) NOT NULL,
    status public.status_reserva NOT NULL DEFAULT 'pendente',
    motivo_cancelamento TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_reserva_finalidade_valida
        CHECK (length(trim(finalidade)) >= 3),

    -- Garante intervalo não-vazio, finito, início < fim e limites padronizados [)
    -- Limites [) permitem reservas consecutivas sem conflito (ex: 08:00-10:00 e 10:00-12:00)
    CONSTRAINT chk_periodo_valido
        CHECK (
            NOT isempty(periodo)
            AND NOT lower_inf(periodo)
            AND NOT upper_inf(periodo)
            AND lower(periodo) < upper(periodo)
            AND lower_inc(periodo)
            AND NOT upper_inc(periodo)
        ),

    -- Duração mínima de 45 minutos e máxima de 3 horas
    CONSTRAINT chk_duracao_permitida
        CHECK (
            (upper(periodo) - lower(periodo)) >= INTERVAL '45 minutes'
            AND (upper(periodo) - lower(periodo)) <= INTERVAL '3 hours'
        ),

    -- Janela oficial UFS: Segunda (1) a Sábado (6), das 07:00 às 22:15 (fuso America/Maceio)
    -- Início e fim devem ocorrer no mesmo dia civil
    CONSTRAINT chk_janela_funcionamento_ufs
        CHECK (
            (lower(periodo) AT TIME ZONE 'America/Maceio')::date = (upper(periodo) AT TIME ZONE 'America/Maceio')::date
            AND EXTRACT(ISODOW FROM (lower(periodo) AT TIME ZONE 'America/Maceio')) BETWEEN 1 AND 6
            AND (lower(periodo) AT TIME ZONE 'America/Maceio')::time >= TIME '07:00:00'
            AND (upper(periodo) AT TIME ZONE 'America/Maceio')::time <= TIME '22:15:00'
        ),

    -- Cancelamento exige motivo obrigatório preenchido
    CONSTRAINT chk_motivo_cancelamento_obrigatorio
        CHECK (
            status <> 'cancelada'
            OR (motivo_cancelamento IS NOT NULL AND length(trim(motivo_cancelamento)) >= 3)
        ),

    -- Bloqueio nativo de conflito de horário no PostgreSQL (gera SQLSTATE 23P01)
    CONSTRAINT excl_conflito_horario
        EXCLUDE USING gist (
            laboratorio_id WITH =,
            periodo WITH &&
        )
        WHERE (status <> 'cancelada')
);

COMMENT ON TABLE public.reservas IS 'Agendamentos pontuais e recorrentes dos laboratórios com proteção nativa anti-conflito (EXCLUDE USING gist).';

-- 4. Tabela de Log/Auditoria de Reservas (Append-Only garantido por trigger)
CREATE TABLE IF NOT EXISTS public.log_reservas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reserva_id INTEGER NOT NULL REFERENCES public.reservas(id) ON DELETE CASCADE,
    alterado_por INTEGER REFERENCES public.usuarios(id) ON DELETE SET NULL,
    acao public.tipo_evento_log NOT NULL,
    status_anterior public.status_reserva,
    status_novo public.status_reserva NOT NULL,
    laboratorio_anterior_id INTEGER REFERENCES public.laboratorios(id) ON DELETE SET NULL,
    laboratorio_novo_id INTEGER REFERENCES public.laboratorios(id) ON DELETE SET NULL,
    periodo_anterior TSTZRANGE,
    periodo_novo TSTZRANGE,
    motivo TEXT,
    alterado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.log_reservas IS 'Trilha de auditoria imutável (append-only) populada automaticamente via triggers da tabela reservas.';
