-- ============================================================================
-- Seed Realista — SIGLab-UFS
-- Popula:
--   • 4 laboratórios oficiais (D1, D2, D3, Hardware)
--   • 8 usuários (incluindo as 3 contas demo: tecnico, professor, monitor)
--   • ~50 reservas (históricas + futuras, 2 séries recorrentes, pendências,
--     aprovações, reagendamentos e cancelamentos com motivo)
--   • Histórico rico gerado automaticamente pelos triggers em log_reservas
-- ============================================================================

BEGIN;

-- Habilita carga histórica controlada apenas dentro desta transação de seed
SELECT set_config('app.bypass_past_check', 'on', true);

-- 1. Carga dos 4 Laboratórios Iniciais da UFS
INSERT INTO public.laboratorios (nome, capacidade, tipo, ativo) VALUES
    ('D1', 30, 'informatica', TRUE),
    ('D2', 30, 'informatica', TRUE),
    ('D3', 30, 'informatica', TRUE),
    ('Hardware', 20, 'hardware', TRUE)
ON CONFLICT (nome) DO NOTHING;

-- 2. Carga de 8 Usuários (as 3 primeiras são as contas demo do Login Híbrido)
INSERT INTO public.usuarios (nome, matricula, email, perfil, ativo) VALUES
    ('Carlos Henrique Silva', 'TEC2024001', 'tecnico@siglab.ufs.br', 'tecnico', TRUE),
    ('Profa. Ana Beatriz Santos', 'SIAPE102938', 'professor@siglab.ufs.br', 'professor', TRUE),
    ('Lucas Oliveira Costa', '202300014512', 'monitor@siglab.ufs.br', 'monitor', TRUE),
    ('Prof. Ricardo Almeida', 'SIAPE104821', 'ricardo.almeida@siglab.ufs.br', 'professor', TRUE),
    ('Profa. Mariana Ferreira', 'SIAPE109312', 'mariana.ferreira@siglab.ufs.br', 'professor', TRUE),
    ('Fernanda Souza (Técnica)', 'TEC2024002', 'fernanda.tecnica@siglab.ufs.br', 'tecnico', TRUE),
    ('Gabriel Mendes Lima', '202400028910', 'gabriel.monitor@siglab.ufs.br', 'monitor', TRUE),
    ('Beatriz Rocha Alves', '202400031105', 'beatriz.monitor@siglab.ufs.br', 'monitor', TRUE)
ON CONFLICT (email) DO NOTHING;

-- 3. Carga de Reservas Realistas (somente se ainda não houver reservas no banco)
DO $$
DECLARE
    v_count INTEGER;
    v_seg_atual DATE;
    v_d1 INTEGER;
    v_d2 INTEGER;
    v_d3 INTEGER;
    v_hw INTEGER;
    v_tec1 INTEGER;
    v_tec2 INTEGER;
    v_prof1 INTEGER;
    v_prof2 INTEGER;
    v_prof3 INTEGER;
    v_mon1 INTEGER;
    v_mon2 INTEGER;
    v_mon3 INTEGER;
    v_res_id INTEGER;
    v_dia DATE;
    v_w INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_count FROM public.reservas;
    IF v_count > 0 THEN
        RAISE NOTICE 'Tabela reservas já possui % registros. Seed de reservas ignorado.', v_count;
        RETURN;
    END IF;

    -- Segunda-feira da semana atual no fuso America/Maceio (garante offsets +0..+5 sempre Seg..Sáb)
    v_seg_atual := date_trunc('week', (NOW() AT TIME ZONE 'America/Maceio')::date)::date;

    SELECT id INTO v_d1 FROM public.laboratorios WHERE nome = 'D1';
    SELECT id INTO v_d2 FROM public.laboratorios WHERE nome = 'D2';
    SELECT id INTO v_d3 FROM public.laboratorios WHERE nome = 'D3';
    SELECT id INTO v_hw FROM public.laboratorios WHERE nome = 'Hardware';

    SELECT id INTO v_tec1 FROM public.usuarios WHERE email = 'tecnico@siglab.ufs.br';
    SELECT id INTO v_prof1 FROM public.usuarios WHERE email = 'professor@siglab.ufs.br';
    SELECT id INTO v_mon1 FROM public.usuarios WHERE email = 'monitor@siglab.ufs.br';
    SELECT id INTO v_prof2 FROM public.usuarios WHERE email = 'ricardo.almeida@siglab.ufs.br';
    SELECT id INTO v_prof3 FROM public.usuarios WHERE email = 'mariana.ferreira@siglab.ufs.br';
    SELECT id INTO v_tec2 FROM public.usuarios WHERE email = 'fernanda.tecnica@siglab.ufs.br';
    SELECT id INTO v_mon2 FROM public.usuarios WHERE email = 'gabriel.monitor@siglab.ufs.br';
    SELECT id INTO v_mon3 FROM public.usuarios WHERE email = 'beatriz.monitor@siglab.ufs.br';

    -- ------------------------------------------------------------------------
    -- A) 3 semanas históricas + semana atual (~34 reservas variadas)
    -- ------------------------------------------------------------------------
    FOR v_w IN -3 .. 0 LOOP
        -- Segunda-feira (+0): D1 manhã (Prof Ana) e D2 tarde (Prof Ricardo)
        v_dia := v_seg_atual + (v_w * 7);
        PERFORM set_config('app.current_user_id', v_prof1::TEXT, true);
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d1, v_prof1,
            tstzrange((v_dia + TIME '08:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '10:00') AT TIME ZONE 'America/Maceio', '[)'),
            'Aula Prática — Engenharia de Dados (SQL Avançado)'
        );

        PERFORM set_config('app.current_user_id', v_prof2::TEXT, true);
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d2, v_prof2,
            tstzrange((v_dia + TIME '14:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '16:00') AT TIME ZONE 'America/Maceio', '[)'),
            'Laboratório de Estruturas de Dados'
        );

        -- Terça-feira (+1): Hardware manhã (Prof Ricardo) + D3 noite (Profa Mariana)
        v_dia := v_seg_atual + (v_w * 7) + 1;
        PERFORM set_config('app.current_user_id', v_prof2::TEXT, true);
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_hw, v_prof2,
            tstzrange((v_dia + TIME '09:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '11:30') AT TIME ZONE 'America/Maceio', '[)'),
            'Prática de Arquitetura de Computadores e Microcontroladores'
        );

        PERFORM set_config('app.current_user_id', v_prof3::TEXT, true);
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d3, v_prof3,
            tstzrange((v_dia + TIME '19:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '21:30') AT TIME ZONE 'America/Maceio', '[)'),
            'Projeto Integrador — Desenvolvimento Web'
        );

        -- Quarta-feira (+2): D1 tarde (Monitor Lucas -> depois aprovado pelo Técnico)
        v_dia := v_seg_atual + (v_w * 7) + 2;
        PERFORM set_config('app.current_user_id', v_mon1::TEXT, true);
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d1, v_mon1,
            tstzrange((v_dia + TIME '15:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '17:00') AT TIME ZONE 'America/Maceio', '[)'),
            'Monitoria de Banco de Dados e PostgreSQL'
        )
        RETURNING id INTO v_res_id;

        IF v_w < 0 THEN
            PERFORM set_config('app.current_user_id', v_tec1::TEXT, true);
            UPDATE public.reservas SET status = 'confirmada' WHERE id = v_res_id;
        END IF;

        -- Quinta-feira (+3): D2 manhã (Profa Mariana) + D1 noite (Prof Ana)
        v_dia := v_seg_atual + (v_w * 7) + 3;
        PERFORM set_config('app.current_user_id', v_prof3::TEXT, true);
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d2, v_prof3,
            tstzrange((v_dia + TIME '10:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '12:00') AT TIME ZONE 'America/Maceio', '[)'),
            'Aula de Engenharia de Software e Testes'
        );

        PERFORM set_config('app.current_user_id', v_prof1::TEXT, true);
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d1, v_prof1,
            tstzrange((v_dia + TIME '18:30') AT TIME ZONE 'America/Maceio', (v_dia + TIME '21:00') AT TIME ZONE 'America/Maceio', '[)'),
            'Minicurso de Modelagem Relacional e Otimização'
        );

        -- Sexta-feira (+4): Hardware tarde (Técnico Carlos) + D3 tarde (Monitor Gabriel)
        v_dia := v_seg_atual + (v_w * 7) + 4;
        PERFORM set_config('app.current_user_id', v_tec1::TEXT, true);
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_hw, v_tec1,
            tstzrange((v_dia + TIME '13:30') AT TIME ZONE 'America/Maceio', (v_dia + TIME '15:30') AT TIME ZONE 'America/Maceio', '[)'),
            'Manutenção Preventiva e Calibração de Osciloscópios'
        );

        PERFORM set_config('app.current_user_id', v_mon2::TEXT, true);
        INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
        VALUES (
            v_d3, v_mon2,
            tstzrange((v_dia + TIME '14:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '16:00') AT TIME ZONE 'America/Maceio', '[)'),
            'Plantão de Dúvidas — Algoritmos e Programação'
        )
        RETURNING id INTO v_res_id;

        IF v_w = -2 THEN
            -- Demonstra cancelamento com motivo obrigatório no histórico
            PERFORM set_config('app.current_user_id', v_mon2::TEXT, true);
            UPDATE public.reservas
            SET status = 'cancelada', motivo_cancelamento = 'Conflito com seminário do departamento'
            WHERE id = v_res_id;
        ELSIF v_w < 0 THEN
            PERFORM set_config('app.current_user_id', v_prof1::TEXT, true);
            UPDATE public.reservas SET status = 'confirmada' WHERE id = v_res_id;
        END IF;

        -- Sábado (+5): D1 manhã (Técnica Fernanda — oficina de extensão)
        IF v_w IN (-2, -1) THEN
            v_dia := v_seg_atual + (v_w * 7) + 5;
            PERFORM set_config('app.current_user_id', v_tec2::TEXT, true);
            INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
            VALUES (
                v_d1, v_tec2,
                tstzrange((v_dia + TIME '08:30') AT TIME ZONE 'America/Maceio', (v_dia + TIME '11:30') AT TIME ZONE 'America/Maceio', '[)'),
                'Oficina de Extensão — Linux e Automação'
            );
        END IF;
    END LOOP;

    -- ------------------------------------------------------------------------
    -- B) 2 Séries Recorrentes Futuras (4 semanas cada = 8 reservas agrupadas)
    -- ------------------------------------------------------------------------
    -- Série 1: Próxima segunda-feira no D1 (10:00–12:00) por 4 semanas — Profa. Ana Beatriz
    v_dia := v_seg_atual + 7;
    PERFORM set_config('app.current_user_id', v_prof1::TEXT, true);
    PERFORM * FROM public.fn_criar_reserva_recorrente(
        v_d1,
        v_prof1,
        (v_dia + TIME '10:00') AT TIME ZONE 'America/Maceio',
        (v_dia + TIME '12:00') AT TIME ZONE 'America/Maceio',
        'Disciplina: Engenharia de Dados (Turma T01)',
        4
    );

    -- Série 2: Próxima quarta-feira no D2 (14:00–16:00) por 4 semanas — Prof. Ricardo
    v_dia := v_seg_atual + 9;
    PERFORM set_config('app.current_user_id', v_prof2::TEXT, true);
    PERFORM * FROM public.fn_criar_reserva_recorrente(
        v_d2,
        v_prof2,
        (v_dia + TIME '14:00') AT TIME ZONE 'America/Maceio',
        (v_dia + TIME '16:00') AT TIME ZONE 'America/Maceio',
        'Disciplina: Sistemas Operacionais (Prática)',
        4
    );

    -- ------------------------------------------------------------------------
    -- C) Reservas Futuras Pendentes (para demonstração da fila de aprovação)
    --    + 2 Reagendamentos e 2 Cancelamentos para enriquecer log_reservas
    -- ------------------------------------------------------------------------
    -- Pendente 1 (Monitor Lucas no D3, próxima terça 15:00–17:00)
    v_dia := v_seg_atual + 8;
    PERFORM set_config('app.current_user_id', v_mon1::TEXT, true);
    INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
    VALUES (
        v_d3, v_mon1,
        tstzrange((v_dia + TIME '15:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '17:00') AT TIME ZONE 'America/Maceio', '[)'),
        'Monitoria Especial — Revisão de Triggers e Views'
    );

    -- Pendente 2 (Monitora Beatriz no Hardware, próxima quinta 14:00–16:00)
    v_dia := v_seg_atual + 10;
    PERFORM set_config('app.current_user_id', v_mon3::TEXT, true);
    INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
    VALUES (
        v_hw, v_mon3,
        tstzrange((v_dia + TIME '14:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '16:00') AT TIME ZONE 'America/Maceio', '[)'),
        'Apoio Prático — Circuitos Digitais e FPGA'
    );

    -- Pendente 3 (Monitor Gabriel no D1, próxima sexta 16:00–18:00)
    v_dia := v_seg_atual + 11;
    PERFORM set_config('app.current_user_id', v_mon2::TEXT, true);
    INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
    VALUES (
        v_d1, v_mon2,
        tstzrange((v_dia + TIME '16:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '18:00') AT TIME ZONE 'America/Maceio', '[)'),
        'Revisão para Prova de Programação Imperativa'
    );

    -- Reagendamento 1 (Profa Mariana cria em D2 e reagenda para D3 -> gera log 'reagendamento')
    v_dia := v_seg_atual + 10;
    PERFORM set_config('app.current_user_id', v_prof3::TEXT, true);
    INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
    VALUES (
        v_d2, v_prof3,
        tstzrange((v_dia + TIME '08:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '10:00') AT TIME ZONE 'America/Maceio', '[)'),
        'Avaliação Prática de Engenharia de Software'
    )
    RETURNING id INTO v_res_id;

    PERFORM set_config('app.audit_reason', 'Realocada para o D3 por disponibilidade de projetor', true);
    UPDATE public.reservas
    SET
        laboratorio_id = v_d3,
        periodo = tstzrange((v_dia + TIME '08:30') AT TIME ZONE 'America/Maceio', (v_dia + TIME '10:30') AT TIME ZONE 'America/Maceio', '[)')
    WHERE id = v_res_id;

    -- Cancelamento futuro 1 (Prof Ricardo cancela reserva no Hardware -> gera log 'cancelamento')
    v_dia := v_seg_atual + 11;
    PERFORM set_config('app.current_user_id', v_prof2::TEXT, true);
    INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
    VALUES (
        v_hw, v_prof2,
        tstzrange((v_dia + TIME '09:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '11:00') AT TIME ZONE 'America/Maceio', '[)'),
        'Oficina de Robótica Educacional'
    )
    RETURNING id INTO v_res_id;

    UPDATE public.reservas
    SET
        status = 'cancelada',
        motivo_cancelamento = 'Equipamentos transferidos temporariamente para feira de ciências'
    WHERE id = v_res_id;

    -- Cancelamento futuro 2 (Técnico Carlos cancela reserva de monitoria)
    v_dia := v_seg_atual + 12;
    PERFORM set_config('app.current_user_id', v_mon3::TEXT, true);
    INSERT INTO public.reservas (laboratorio_id, usuario_id, periodo, finalidade)
    VALUES (
        v_d2, v_mon3,
        tstzrange((v_dia + TIME '09:00') AT TIME ZONE 'America/Maceio', (v_dia + TIME '11:00') AT TIME ZONE 'America/Maceio', '[)'),
        'Grupo de Estudos — Redes de Computadores'
    )
    RETURNING id INTO v_res_id;

    PERFORM set_config('app.current_user_id', v_tec1::TEXT, true);
    UPDATE public.reservas
    SET
        status = 'cancelada',
        motivo_cancelamento = 'Atualização programada de switches no sábado pela manhã'
    WHERE id = v_res_id;

    RAISE NOTICE 'Seed SIGLab-UFS concluído com sucesso!';
END $$;

COMMIT;
