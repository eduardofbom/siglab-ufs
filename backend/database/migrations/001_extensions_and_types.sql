-- ============================================================================
-- Migration 001: Extensões e Tipos ENUM
-- Projeto: SIGLab-UFS (Sistema Integrado de Gestão de Laboratórios da UFS)
-- Disciplina: Engenharia de Dados — Sistemas de Informação (UFS)
-- ============================================================================

-- Extensão necessária para combinar tipos escalares (INTEGER com operador =)
-- com tipos de intervalo (TSTZRANGE com operador &&) no mesmo índice GiST.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Extensão para geração de UUIDs (fallback caso necessário além do nativo gen_random_uuid)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Perfis de acesso do sistema
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'perfil_usuario') THEN
        CREATE TYPE public.perfil_usuario AS ENUM ('professor', 'tecnico', 'monitor');
    END IF;
END $$;

-- Classificação física dos laboratórios
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_laboratorio') THEN
        CREATE TYPE public.tipo_laboratorio AS ENUM ('informatica', 'hardware');
    END IF;
END $$;

-- Ciclo de vida de uma reserva
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'status_reserva') THEN
        CREATE TYPE public.status_reserva AS ENUM ('pendente', 'confirmada', 'cancelada');
    END IF;
END $$;

-- Tipos de eventos gravados automaticamente pelo trigger de auditoria
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_evento_log') THEN
        CREATE TYPE public.tipo_evento_log AS ENUM (
            'criacao',
            'mudanca_status',
            'reagendamento',
            'cancelamento'
        );
    END IF;
END $$;
