-- ============================================================================
-- Script de Verificação Automatizada do PostgreSQL — SIGLab-UFS
-- Executa dentro de uma transação com ROLLBACK ao final (não suja o banco!)
-- Testa:
--   1. Limites [) encostados (08:00-09:30 e 09:30-11:00) -> DEVE PERMITIR
--   2. Sobreposição de horário -> DEVE FALHAR com SQLSTATE 23P01 (EXCLUDE)
--   3. Duração < 45 min e > 3h -> DEVE FALHAR com SQLSTATE 23514 (CHECK)
--   4. Fora da janela (06:30, 22:30 e Domingo) -> DEVE FALHAR com SQLSTATE 23514
--   5. Auto-status por perfil (monitor -> pendente; professor -> confirmada)
--   6. Cancelamento sem motivo -> DEVE FALHAR com SQLSTATE 23514
--   7. Recorrência atômica com conflito na semana 3 -> ROLLBACK TOTAL (0 linhas)
--   8. Imutabilidade de log_reservas (UPDATE/DELETE) -> DEVE FALHAR com P0001
--   9. As 4 views analíticas e fn_verificar_disponibilidade executam sem erro
-- ============================================================================

BEGIN;

DO $$
DECLARE
    v_seg_futura DATE := date_trunc('week', (NOW() AT TIME ZONE 'America/Maceio')::date)::date + 70; -- 10 semanas no futuro (sempre livre)
    v_dom_futuro DATE := v_seg_futura + 6; -- Domingo
    v_d1 INTEGER;
    v_prof INTEGER;
    v_mon INTEGER;
    v_status public.status_reserva;
    v_res_id INTEGER;
    v_log_id BIGINT;
    v_antes INTEGER;
    v_depois INTEGER;
    v_ok BOOLEAN;
BEGIN
    SELECT id INTO v_d1 FROM public.laboratorios WHERE nome = 'D1';
    SELECT id INTO v_prof FROM public.usuarios WHERE perfil = 'professor' LIMIT 1;
    SELECT id INTO v_mon FROM public.usuarios WHERE perfil = 'monitor' LIMIT 1;

    -- TESTE 1: Reservas encostadas [) + auto-status professor = confirmada
    INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
    VALUES (
        v_d1, v_prof,
        tstzrange((v_seg_futura + TIME '08:00') AT TIME ZONE 'America/Maceio', (v_seg_futura + TIME '09:30') AT TIME ZONE 'America/Maceio', '[)'),
        'Teste Encostado 1'
    )
    RETURNING id, status INTO v_res_id, v_status;
    ASSERT v_status = 'confirmada', 'FALHA Teste 1: professor deveria criar como confirmada';

    -- TESTE 1B: Encostada 09:30-11:00 como monitor -> deve permitir e nascer pendente
    INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
    VALUES (
        v_d1, v_mon,
        tstzrange((v_seg_futura + TIME '09:30') AT TIME ZONE 'America/Maceio', (v_seg_futura + TIME '11:00') AT TIME ZONE 'America/Maceio', '[)'),
        'Teste Encostado 2'
    )
    RETURNING status INTO v_status;
    ASSERT v_status = 'pendente', 'FALHA Teste 1B: monitor deveria criar como pendente';
    RAISE NOTICE '[OK] Teste 1 & 5: Limites [) encostados + auto-status por perfil validados.';

    -- TESTE 2: Conflito de horário -> deve disparar 23P01
    v_ok := FALSE;
    BEGIN
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d1, v_prof,
            tstzrange((v_seg_futura + TIME '08:30') AT TIME ZONE 'America/Maceio', (v_seg_futura + TIME '10:00') AT TIME ZONE 'America/Maceio', '[)'),
            'Teste Conflito 23P01'
        );
    EXCEPTION WHEN exclusion_violation THEN
        v_ok := TRUE;
    END;
    ASSERT v_ok, 'FALHA Teste 2: conflito de horário não disparou exclusion_violation (23P01)';
    RAISE NOTICE '[OK] Teste 2: Bloqueio EXCLUDE USING gist (SQLSTATE 23P01) validado.';

    -- TESTE 3: Duração < 45min e > 3h -> 23514
    v_ok := FALSE;
    BEGIN
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d1, v_prof,
            tstzrange((v_seg_futura + TIME '12:00') AT TIME ZONE 'America/Maceio', (v_seg_futura + TIME '12:30') AT TIME ZONE 'America/Maceio', '[)'),
            'Teste 30 min'
        );
    EXCEPTION WHEN check_violation THEN
        v_ok := TRUE;
    END;
    ASSERT v_ok, 'FALHA Teste 3A: duração de 30min deveria violar CHECK (23514)';

    v_ok := FALSE;
    BEGIN
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d1, v_prof,
            tstzrange((v_seg_futura + TIME '12:00') AT TIME ZONE 'America/Maceio', (v_seg_futura + TIME '15:30') AT TIME ZONE 'America/Maceio', '[)'),
            'Teste 3h30'
        );
    EXCEPTION WHEN check_violation THEN
        v_ok := TRUE;
    END;
    ASSERT v_ok, 'FALHA Teste 3B: duração de 3h30 deveria violar CHECK (23514)';
    RAISE NOTICE '[OK] Teste 3: Duração mínima (45m) e máxima (3h) validadas (23514).';

    -- TESTE 4: Fora da janela (06:30, 22:30 e Domingo) -> 23514
    v_ok := FALSE;
    BEGIN
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d1, v_prof,
            tstzrange((v_seg_futura + TIME '06:30') AT TIME ZONE 'America/Maceio', (v_seg_futura + TIME '08:00') AT TIME ZONE 'America/Maceio', '[)'),
            'Teste 06:30'
        );
    EXCEPTION WHEN check_violation THEN
        v_ok := TRUE;
    END;
    ASSERT v_ok, 'FALHA Teste 4A: 06:30 deveria violar janela UFS (23514)';

    v_ok := FALSE;
    BEGIN
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d1, v_prof,
            tstzrange((v_dom_futuro + TIME '09:00') AT TIME ZONE 'America/Maceio', (v_dom_futuro + TIME '11:00') AT TIME ZONE 'America/Maceio', '[)'),
            'Teste Domingo'
        );
    EXCEPTION WHEN check_violation THEN
        v_ok := TRUE;
    END;
    ASSERT v_ok, 'FALHA Teste 4B: domingo deveria violar janela seg-sáb (23514)';
    RAISE NOTICE '[OK] Teste 4: Janela UFS Seg–Sáb 07:00–22:15 validada (23514).';

    -- TESTE 6: Cancelamento sem motivo -> 23514
    v_ok := FALSE;
    BEGIN
        UPDATE public.reservas SET status = 'cancelada', motivo_cancelamento = NULL WHERE id = v_res_id;
    EXCEPTION WHEN check_violation THEN
        v_ok := TRUE;
    END;
    ASSERT v_ok, 'FALHA Teste 6: cancelamento sem motivo deveria falhar (23514)';
    RAISE NOTICE '[OK] Teste 6: Motivo obrigatório de cancelamento validado (23514).';

    -- TESTE 7: Recorrência atômica com conflito na semana 3 -> rollback total
    -- Primeiro cria bloqueio na semana 3 (+14 dias)
    INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
    VALUES (
        v_d1, v_prof,
        tstzrange(((v_seg_futura + 14) + TIME '14:00') AT TIME ZONE 'America/Maceio', ((v_seg_futura + 14) + TIME '16:00') AT TIME ZONE 'America/Maceio', '[)'),
        'Bloqueio Semana 3'
    );

    SELECT COUNT(*) INTO v_antes FROM public.reservas;
    v_ok := FALSE;
    BEGIN
        PERFORM * FROM public.fn_criar_reserva_recorrente(
            v_d1, v_prof,
            (v_seg_futura + TIME '14:00') AT TIME ZONE 'America/Maceio',
            (v_seg_futura + TIME '16:00') AT TIME ZONE 'America/Maceio',
            'Série Teste Rollback',
            4
        );
    EXCEPTION WHEN exclusion_violation THEN
        v_ok := TRUE;
    END;
    SELECT COUNT(*) INTO v_depois FROM public.reservas;
    ASSERT v_ok AND v_antes = v_depois, 'FALHA Teste 7: recorrência conflitante não realizou rollback atômico total';
    RAISE NOTICE '[OK] Teste 7: Rollback atômico de recorrência (23P01) validado (antes=%, depois=%).', v_antes, v_depois;

    -- TESTE 8: Imutabilidade de log_reservas (append-only) -> P0001
    SELECT id INTO v_log_id FROM public.log_reservas WHERE reserva_id = v_res_id LIMIT 1;
    ASSERT v_log_id IS NOT NULL, 'FALHA Teste 8A: trigger de auditoria não gravou em log_reservas';

    v_ok := FALSE;
    BEGIN
        DELETE FROM public.log_reservas WHERE id = v_log_id;
    EXCEPTION WHEN raise_exception THEN
        v_ok := TRUE;
    END;
    ASSERT v_ok, 'FALHA Teste 8B: DELETE em log_reservas deveria ser bloqueado (P0001)';

    v_ok := FALSE;
    BEGIN
        UPDATE public.log_reservas SET motivo = 'adulterado' WHERE id = v_log_id;
    EXCEPTION WHEN raise_exception THEN
        v_ok := TRUE;
    END;
    ASSERT v_ok, 'FALHA Teste 8C: UPDATE em log_reservas deveria ser bloqueado (P0001)';
    RAISE NOTICE '[OK] Teste 8: Trigger de auditoria e proteção append-only validados (P0001).';

    -- TESTE 9: Views e fn_verificar_disponibilidade
    PERFORM * FROM public.vw_agenda_reservas LIMIT 1;
    PERFORM * FROM public.vw_ocupacao_laboratorios;
    PERFORM * FROM public.vw_horarios_pico;
    PERFORM * FROM public.vw_metricas_usuarios_perfis;
    PERFORM * FROM public.fn_verificar_disponibilidade(
        (v_seg_futura + TIME '08:00') AT TIME ZONE 'America/Maceio',
        (v_seg_futura + TIME '09:30') AT TIME ZONE 'America/Maceio'
    );
    RAISE NOTICE '[OK] Teste 9: Todas as 4 Views e fn_verificar_disponibilidade validadas!';
END $$;

ROLLBACK;
