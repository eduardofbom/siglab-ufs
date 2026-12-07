import {
  CheckCircle2,
  Clock,
  Cpu,
  Monitor,
  Repeat,
  Shield,
  UserCheck,
  GraduationCap,
  XCircle,
} from "lucide-react";
import type {
  PerfilUsuario,
  StatusReserva,
  TipoEventoLog,
  TipoLaboratorio,
} from "../../types/api";

export function StatusReservaBadge({ status }: { status: StatusReserva }) {
  if (status === "confirmada") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/70">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Confirmada
      </span>
    );
  }
  if (status === "pendente") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800/70">
        <Clock className="h-3.5 w-3.5" />
        Pendente
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800/70">
      <XCircle className="h-3.5 w-3.5" />
      Cancelada
    </span>
  );
}

export function PerfilBadge({ perfil }: { perfil: PerfilUsuario }) {
  if (perfil === "tecnico") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800 ring-1 ring-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-800/70">
        <Shield className="h-3 w-3" />
        Técnico
      </span>
    );
  }
  if (perfil === "professor") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2.5 py-0.5 text-xs font-semibold text-cyan-800 ring-1 ring-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:ring-cyan-800/70">
        <GraduationCap className="h-3.5 w-3.5" />
        Professor
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800 ring-1 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800/70">
      <UserCheck className="h-3 w-3" />
      Monitor
    </span>
  );
}

export function TipoLabBadge({ tipo }: { tipo: TipoLaboratorio }) {
  if (tipo === "hardware") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700 ring-1 ring-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:ring-violet-800/70">
        <Cpu className="h-3 w-3" />
        Hardware
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700 ring-1 ring-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-800/70">
      <Monitor className="h-3 w-3" />
      Informática
    </span>
  );
}

export function AtivoBadge({
  ativo,
  inactiveLabel = "Inativo",
}: {
  ativo: boolean;
  inactiveLabel?: string;
}) {
  return ativo ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/70">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Ativo
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
      {inactiveLabel}
    </span>
  );
}

export function RecorrenciaBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-cyan-50 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-800 ring-1 ring-cyan-200 dark:bg-cyan-950/70 dark:text-cyan-300 dark:ring-cyan-800/70">
      <Repeat className="h-3 w-3" />
      Série
    </span>
  );
}

const ACAO_CONFIG: Record<TipoEventoLog, { label: string; classes: string }> = {
  criacao: {
    label: "Criação",
    classes:
      "bg-blue-50 text-blue-800 ring-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-800/70",
  },
  mudanca_status: {
    label: "Mudança de Status",
    classes:
      "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/70",
  },
  reagendamento: {
    label: "Reagendamento",
    classes:
      "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800/70",
  },
  cancelamento: {
    label: "Cancelamento",
    classes:
      "bg-rose-50 text-rose-800 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800/70",
  },
};

export function AcaoLogBadge({ acao }: { acao: TipoEventoLog }) {
  const cfg = ACAO_CONFIG[acao];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${cfg.classes}`}
    >
      {cfg.label}
    </span>
  );
}
