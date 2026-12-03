-- ============================================================================
-- Migration 003: Índices Estratégicos (Parciais e Compostos)
-- Projeto: SIGLab-UFS
-- ============================================================================

-- Índice B-Tree parcial para consultas frequentes da agenda ativa por laboratório e início
CREATE INDEX IF NOT EXISTS idx_reservas_ativas_lab_inicio
    ON public.reservas (laboratorio_id, lower(periodo))
    WHERE status <> 'cancelada';

-- Índice para "Minhas Reservas" e fila de aprovações pendentes
CREATE INDEX IF NOT EXISTS idx_reservas_usuario_status
    ON public.reservas (usuario_id, status);

-- Índice parcial para operações em séries recorrentes (cancelamento ou consulta por grupo)
CREATE INDEX IF NOT EXISTS idx_reservas_grupo_recorrencia
    ON public.reservas (grupo_recorrencia_id)
    WHERE grupo_recorrencia_id IS NOT NULL;

-- Índice composto para timeline instantânea de uma reserva específica
CREATE INDEX IF NOT EXISTS idx_log_reservas_reserva_data
    ON public.log_reservas (reserva_id, alterado_em DESC);

-- Índice composto para auditoria global filtrada por tipo de ação e data
CREATE INDEX IF NOT EXISTS idx_log_reservas_acao_data
    ON public.log_reservas (acao, alterado_em DESC);

-- Índice para lookup rápido de usuário autenticado pelo UUID do Supabase Auth
CREATE INDEX IF NOT EXISTS idx_usuarios_auth_user_id
    ON public.usuarios (auth_user_id)
    WHERE auth_user_id IS NOT NULL;
