-- ============================================================================
-- Migration 007: Camada Analítica e Operacional (4 Views SQL)
-- Projeto: SIGLab-UFS
-- Recursos demonstrados: CTEs, generate_series, FILTER (WHERE ...), Window Functions
-- ============================================================================

-- 1. View Operacional de Agenda (pronta para calendário e listagem de reservas)
CREATE OR REPLACE VIEW public.vw_agenda_reservas
WITH (security_invoker = true) AS
SELECT
    r.id,
    r.laboratorio_id,
    l.nome AS laboratorio_nome,
    l.tipo AS laboratorio_tipo,
    r.usuario_id,
    u.nome AS usuario_nome,
    u.perfil AS usuario_perfil,
    r.grupo_recorrencia_id,
    lower(r.periodo) AS inicio,
    upper(r.periodo) AS fim,
    ROUND(EXTRACT(EPOCH FROM (upper(r.periodo) - lower(r.periodo))) / 60.0)::INTEGER AS duracao_minutos,
    r.finalidade,
    r.status,
    r.motivo_cancelamento,
    r.criado_em,
    r.atualizado_em
FROM public.reservas r
INNER JOIN public.laboratorios l ON l.id = r.laboratorio_id
INNER JOIN public.usuarios u ON u.id = r.usuario_id;

-- 2. View Analítica: Taxa de Ocupação e Cancelamento por Laboratório (últimos 30 dias)
-- Considera janela útil oficial UFS: 07:00 às 22:15 = 15,25 horas/dia (Seg–Sáb)
CREATE OR REPLACE VIEW public.vw_ocupacao_laboratorios
WITH (security_invoker = true) AS
WITH dias_uteis_30d AS (
    SELECT COUNT(*)::NUMERIC AS qtd_dias_uteis
    FROM generate_series(
        ((NOW() AT TIME ZONE 'America/Maceio')::date - INTERVAL '29 days')::date,
        (NOW() AT TIME ZONE 'America/Maceio')::date,
        INTERVAL '1 day'
    ) AS d(dia)
    WHERE EXTRACT(ISODOW FROM d.dia) BETWEEN 1 AND 6
),
resumo_por_lab AS (
    SELECT
        l.id AS laboratorio_id,
        l.nome AS laboratorio_nome,
        l.tipo,
        l.capacidade,
        l.ativo,
        COUNT(r.id) FILTER (WHERE r.status <> 'cancelada') AS reservas_ativas,
        COUNT(r.id) FILTER (WHERE r.status = 'pendente') AS reservas_pendentes,
        COUNT(r.id) FILTER (WHERE r.status = 'cancelada') AS reservas_canceladas,
        COUNT(r.id) AS total_reservas,
        COALESCE(
            SUM(EXTRACT(EPOCH FROM (upper(r.periodo) - lower(r.periodo))) / 3600.0)
            FILTER (WHERE r.status <> 'cancelada'),
            0
        ) AS horas_reservadas
    FROM public.laboratorios l
    LEFT JOIN public.reservas r
        ON r.laboratorio_id = l.id
       AND lower(r.periodo) >= (NOW() - INTERVAL '30 days')
       AND lower(r.periodo) <= (NOW() + INTERVAL '30 days')
    GROUP BY l.id, l.nome, l.tipo, l.capacidade, l.ativo
)
SELECT
    r.laboratorio_id,
    r.laboratorio_nome,
    r.tipo,
    r.capacidade,
    r.ativo,
    r.reservas_ativas::INTEGER,
    r.reservas_pendentes::INTEGER,
    r.reservas_canceladas::INTEGER,
    ROUND(r.horas_reservadas::NUMERIC, 2) AS horas_reservadas,
    ROUND(
        LEAST(
            100.0,
            CASE
                WHEN (du.qtd_dias_uteis * 15.25) > 0
                THEN (r.horas_reservadas / (du.qtd_dias_uteis * 15.25)) * 100.0
                ELSE 0
            END
        )::NUMERIC,
        2
    ) AS taxa_ocupacao_pct,
    ROUND(
        CASE
            WHEN r.total_reservas > 0
            THEN (r.reservas_canceladas::NUMERIC / r.total_reservas::NUMERIC) * 100.0
            ELSE 0
        END,
        2
    ) AS taxa_cancelamento_pct
FROM resumo_por_lab r
CROSS JOIN dias_uteis_30d du
ORDER BY taxa_ocupacao_pct DESC, r.laboratorio_nome ASC;

-- 3. View Analítica: Matriz Completa de Horários de Pico (Heatmap Seg–Sáb x 07h–21h)
-- Usa generate_series para garantir que todas as células existam (mesmo com 0 reservas)
CREATE OR REPLACE VIEW public.vw_horarios_pico
WITH (security_invoker = true) AS
WITH grade AS (
    SELECT
        d.dia_semana,
        CASE d.dia_semana
            WHEN 1 THEN 'Seg'
            WHEN 2 THEN 'Ter'
            WHEN 3 THEN 'Qua'
            WHEN 4 THEN 'Qui'
            WHEN 5 THEN 'Sex'
            WHEN 6 THEN 'Sáb'
        END AS dia_label,
        h.hora
    FROM generate_series(1, 6) AS d(dia_semana)
    CROSS JOIN generate_series(7, 21) AS h(hora)
),
reservas_expandidas AS (
    SELECT
        EXTRACT(ISODOW FROM (lower(r.periodo) AT TIME ZONE 'America/Maceio'))::INTEGER AS dia_semana,
        gs.hora::INTEGER AS hora,
        r.id AS reserva_id
    FROM public.reservas r
    CROSS JOIN LATERAL generate_series(
        EXTRACT(HOUR FROM (lower(r.periodo) AT TIME ZONE 'America/Maceio'))::INTEGER,
        GREATEST(
            EXTRACT(HOUR FROM (lower(r.periodo) AT TIME ZONE 'America/Maceio'))::INTEGER,
            EXTRACT(HOUR FROM ((upper(r.periodo) - INTERVAL '1 minute') AT TIME ZONE 'America/Maceio'))::INTEGER
        )
    ) AS gs(hora)
    WHERE r.status <> 'cancelada'
)
SELECT
    g.dia_semana,
    g.dia_label,
    g.hora,
    COUNT(re.reserva_id)::INTEGER AS total_reservas
FROM grade g
LEFT JOIN reservas_expandidas re
    ON re.dia_semana = g.dia_semana
   AND re.hora = g.hora
GROUP BY g.dia_semana, g.dia_label, g.hora
ORDER BY g.dia_semana, g.hora;

-- 4. View Analítica: Métricas e Ranking de Usuários/Perfis (Window Functions)
CREATE OR REPLACE VIEW public.vw_metricas_usuarios_perfis
WITH (security_invoker = true) AS
WITH base AS (
    SELECT
        u.id AS usuario_id,
        u.nome AS usuario_nome,
        u.perfil,
        COUNT(r.id) AS total_reservas,
        COUNT(r.id) FILTER (WHERE r.status <> 'cancelada') AS reservas_ativas,
        COUNT(r.id) FILTER (WHERE r.status = 'cancelada') AS reservas_canceladas,
        COALESCE(
            SUM(EXTRACT(EPOCH FROM (upper(r.periodo) - lower(r.periodo))) / 3600.0)
            FILTER (WHERE r.status <> 'cancelada'),
            0
        ) AS horas_alocadas
    FROM public.usuarios u
    LEFT JOIN public.reservas r ON r.usuario_id = u.id
    GROUP BY u.id, u.nome, u.perfil
)
SELECT
    RANK() OVER (ORDER BY b.horas_alocadas DESC, b.reservas_ativas DESC, b.usuario_nome ASC)::INTEGER AS ranking,
    b.usuario_id,
    b.usuario_nome,
    b.perfil,
    b.total_reservas::INTEGER,
    b.reservas_ativas::INTEGER,
    b.reservas_canceladas::INTEGER,
    ROUND(b.horas_alocadas::NUMERIC, 2) AS horas_alocadas,
    ROUND(
        SUM(b.horas_alocadas) OVER (PARTITION BY b.perfil)::NUMERIC,
        2
    ) AS horas_totais_perfil,
    ROUND(
        CASE
            WHEN b.total_reservas > 0
            THEN (b.reservas_canceladas::NUMERIC / b.total_reservas::NUMERIC) * 100.0
            ELSE 0
        END,
        2
    ) AS taxa_cancelamento_pct
FROM base b
ORDER BY ranking, b.usuario_nome;
