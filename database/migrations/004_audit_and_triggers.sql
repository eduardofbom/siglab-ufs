-- ============================================================================
-- Migration 004: Triggers de Integridade Contextual e Auditoria Imutável
-- Projeto: SIGLab-UFS
-- ============================================================================

-- Resolve o usuario_id que está executando a operação atual:
-- 1) Prioriza a variável transacional 'app.current_user_id' (definida pelo backend Express via SET LOCAL)
-- 2) Fallback para auth.uid() (quando acessado via Supabase Auth/PostgREST)
CREATE OR REPLACE FUNCTION public.fn_resolver_usuario_atual()
RETURNS INTEGER
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_setting TEXT;
    v_uid UUID;
    v_user_id INTEGER;
BEGIN
    v_setting := NULLIF(current_setting('app.current_user_id', true), '');
    IF v_setting IS NOT NULL THEN
        RETURN v_setting::INTEGER;
    END IF;

    BEGIN
        v_uid := auth.uid();
    EXCEPTION WHEN OTHERS THEN
        v_uid := NULL;
    END;

    IF v_uid IS NOT NULL THEN
        SELECT id INTO v_user_id
        FROM public.usuarios
        WHERE auth_user_id = v_uid
        LIMIT 1;
        RETURN v_user_id;
    END IF;

    RETURN NULL;
END;
$$;

-- Trigger genérico para manter atualizado_em sincronizado
CREATE OR REPLACE FUNCTION public.fn_atualizar_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.atualizado_em := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_laboratorios_atualizado_em ON public.laboratorios;
CREATE TRIGGER trg_laboratorios_atualizado_em
BEFORE UPDATE ON public.laboratorios
FOR EACH ROW
EXECUTE FUNCTION public.fn_atualizar_timestamp();

DROP TRIGGER IF EXISTS trg_usuarios_atualizado_em ON public.usuarios;
CREATE TRIGGER trg_usuarios_atualizado_em
BEFORE UPDATE ON public.usuarios
FOR EACH ROW
EXECUTE FUNCTION public.fn_atualizar_timestamp();

DROP TRIGGER IF EXISTS trg_reservas_atualizado_em ON public.reservas;
CREATE TRIGGER trg_reservas_atualizado_em
BEFORE UPDATE ON public.reservas
FOR EACH ROW
EXECUTE FUNCTION public.fn_atualizar_timestamp();

-- Validações contextuais e definição automática de status inicial por perfil
CREATE OR REPLACE FUNCTION public.fn_validar_e_preparar_reserva()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_lab_ativo BOOLEAN;
    v_lab_nome VARCHAR(50);
    v_user_ativo BOOLEAN;
    v_user_perfil public.perfil_usuario;
    v_bypass_past BOOLEAN;
BEGIN
    v_bypass_past := COALESCE(current_setting('app.bypass_past_check', true), 'off') = 'on';

    IF TG_OP = 'INSERT' THEN
        -- Verifica laboratório ativo
        SELECT ativo, nome INTO v_lab_ativo, v_lab_nome
        FROM public.laboratorios
        WHERE id = NEW.laboratorio_id;

        IF NOT FOUND OR v_lab_ativo IS NOT TRUE THEN
            RAISE EXCEPTION 'O laboratório "%" está inativo ou em manutenção e não aceita novas reservas.', COALESCE(v_lab_nome, NEW.laboratorio_id::TEXT)
                USING ERRCODE = 'P0001';
        END IF;

        -- Verifica usuário ativo e obtém perfil
        SELECT ativo, perfil INTO v_user_ativo, v_user_perfil
        FROM public.usuarios
        WHERE id = NEW.usuario_id;

        IF NOT FOUND OR v_user_ativo IS NOT TRUE THEN
            RAISE EXCEPTION 'Usuário inativo ou inexistente não pode realizar reservas.'
                USING ERRCODE = 'P0001';
        END IF;

        -- Bloqueia criação de reservas no passado (exceto carga controlada de seed histórico)
        IF NOT v_bypass_past AND lower(NEW.periodo) <= NOW() THEN
            RAISE EXCEPTION 'Não é permitido criar reservas com data/hora de início no passado.'
                USING ERRCODE = 'P0001';
        END IF;

        -- Regra automática de status por perfil:
        -- professor e tecnico -> confirmada; monitor -> pendente
        IF v_user_perfil IN ('professor', 'tecnico') THEN
            NEW.status := 'confirmada';
        ELSE
            NEW.status := 'pendente';
        END IF;

        NEW.motivo_cancelamento := NULL;
        RETURN NEW;

    ELSIF TG_OP = 'UPDATE' THEN
        -- Impede reativação de reserva cancelada
        IF OLD.status = 'cancelada' AND NEW.status <> 'cancelada' THEN
            RAISE EXCEPTION 'Não é permitido reativar uma reserva já cancelada. Crie um novo agendamento.'
                USING ERRCODE = 'P0001';
        END IF;

        -- Bloqueia alterações/reagendamentos/cancelamentos em reservas que já ocorreram ou iniciaram
        IF NOT v_bypass_past AND lower(OLD.periodo) <= NOW() THEN
            RAISE EXCEPTION 'Não é permitido alterar, reagendar ou cancelar reservas que já iniciaram ou ocorreram no passado.'
                USING ERRCODE = 'P0001';
        END IF;

        -- Em reagendamentos, exige novo período futuro e laboratório destino ativo
        IF NEW.periodo IS DISTINCT FROM OLD.periodo AND NOT v_bypass_past AND lower(NEW.periodo) <= NOW() THEN
            RAISE EXCEPTION 'O novo horário do reagendamento deve estar no futuro.'
                USING ERRCODE = 'P0001';
        END IF;

        IF NEW.status <> 'cancelada' AND (NEW.laboratorio_id IS DISTINCT FROM OLD.laboratorio_id OR NEW.periodo IS DISTINCT FROM OLD.periodo) THEN
            SELECT ativo, nome INTO v_lab_ativo, v_lab_nome
            FROM public.laboratorios
            WHERE id = NEW.laboratorio_id;

            IF NOT FOUND OR v_lab_ativo IS NOT TRUE THEN
                RAISE EXCEPTION 'O laboratório de destino "%" está inativo ou em manutenção.', COALESCE(v_lab_nome, NEW.laboratorio_id::TEXT)
                    USING ERRCODE = 'P0001';
            END IF;
        END IF;

        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_e_preparar_reserva ON public.reservas;
CREATE TRIGGER trg_validar_e_preparar_reserva
BEFORE INSERT OR UPDATE ON public.reservas
FOR EACH ROW
EXECUTE FUNCTION public.fn_validar_e_preparar_reserva();

-- Trigger de Auditoria Automática em log_reservas
CREATE OR REPLACE FUNCTION public.fn_auditar_reserva()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor INTEGER;
    v_acao public.tipo_evento_log;
    v_motivo TEXT;
BEGIN
    v_actor := COALESCE(public.fn_resolver_usuario_atual(), NEW.usuario_id);

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.log_reservas (
            reserva_id,
            alterado_por,
            acao,
            status_anterior,
            status_novo,
            laboratorio_anterior_id,
            laboratorio_novo_id,
            periodo_anterior,
            periodo_novo,
            motivo
        ) VALUES (
            NEW.id,
            v_actor,
            'criacao',
            NULL,
            NEW.status,
            NULL,
            NEW.laboratorio_id,
            NULL,
            NEW.periodo,
            NULL
        );
        RETURN NEW;

    ELSIF TG_OP = 'UPDATE' THEN
        -- Só registra auditoria se houve mudança relevante de negócio
        IF OLD.status IS DISTINCT FROM NEW.status
           OR OLD.periodo IS DISTINCT FROM NEW.periodo
           OR OLD.laboratorio_id IS DISTINCT FROM NEW.laboratorio_id THEN

            IF NEW.status = 'cancelada' AND OLD.status <> 'cancelada' THEN
                v_acao := 'cancelamento';
                v_motivo := NEW.motivo_cancelamento;
            ELSIF OLD.periodo IS DISTINCT FROM NEW.periodo
                  OR OLD.laboratorio_id IS DISTINCT FROM NEW.laboratorio_id THEN
                v_acao := 'reagendamento';
                v_motivo := NULLIF(current_setting('app.audit_reason', true), '');
            ELSE
                v_acao := 'mudanca_status';
                v_motivo := NULLIF(current_setting('app.audit_reason', true), '');
            END IF;

            INSERT INTO public.log_reservas (
                reserva_id,
                alterado_por,
                acao,
                status_anterior,
                status_novo,
                laboratorio_anterior_id,
                laboratorio_novo_id,
                periodo_anterior,
                periodo_novo,
                motivo
            ) VALUES (
                NEW.id,
                v_actor,
                v_acao,
                OLD.status,
                NEW.status,
                OLD.laboratorio_id,
                NEW.laboratorio_id,
                OLD.periodo,
                NEW.periodo,
                v_motivo
            );
        END IF;

        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auditar_reserva ON public.reservas;
CREATE TRIGGER trg_auditar_reserva
AFTER INSERT OR UPDATE ON public.reservas
FOR EACH ROW
EXECUTE FUNCTION public.fn_auditar_reserva();

-- Proteção Append-Only: impede qualquer UPDATE ou DELETE na tabela log_reservas
CREATE OR REPLACE FUNCTION public.fn_bloquear_alteracao_log_reservas()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'A tabela log_reservas é imutável (append-only): operações de % são proibidas.', TG_OP
        USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS trg_bloquear_alteracao_log_reservas ON public.log_reservas;
CREATE TRIGGER trg_bloquear_alteracao_log_reservas
BEFORE UPDATE OR DELETE ON public.log_reservas
FOR EACH ROW
EXECUTE FUNCTION public.fn_bloquear_alteracao_log_reservas();
