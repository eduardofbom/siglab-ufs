import { AlertCircle, ChevronDown, ChevronUp, Database } from "lucide-react";
import { useState } from "react";
import { ApiClientError } from "../../services/api";
import type { ApiErrorPayload } from "../../types/api";

interface PgErrorAlertProps {
  error: unknown;
  className?: string;
}

export function extractErrorPayload(error: unknown): ApiErrorPayload | null {
  if (!error) return null;
  if (error instanceof ApiClientError) {
    return error.payload;
  }
  if (error instanceof Error) {
    return {
      error: error.message,
      code: "INTERNAL_ERROR",
    };
  }
  if (typeof error === "string") {
    return {
      error,
      code: "VALIDATION_ERROR",
    };
  }
  return {
    error: "Ocorreu um erro inesperado.",
    code: "INTERNAL_ERROR",
  };
}

export function PgErrorAlert({ error, className = "" }: PgErrorAlertProps) {
  const [expanded, setExpanded] = useState(false);
  const payload = extractErrorPayload(error);

  if (!payload) return null;

  const hasTechnicalDetails = Boolean(
    payload.pgCode || payload.constraint || payload.detail
  );

  return (
    <div
      role="alert"
      className={`rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-100 ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-snug">{payload.error}</p>

          {hasTechnicalDetails && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {payload.pgCode && (
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white/80 px-2 py-0.5 font-mono-tabular text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
                  <Database className="h-3 w-3" />
                  PostgreSQL {payload.pgCode}
                </span>
              )}
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 underline-offset-2 hover:underline dark:text-rose-300"
              >
                {expanded ? "Ocultar detalhes técnicos" : "Ver detalhes técnicos"}
                {expanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          )}

          {hasTechnicalDetails && expanded && (
            <div className="sql-console mt-2.5 rounded-lg border border-slate-800 p-3 text-xs leading-relaxed">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-300">
                <span>
                  <strong className="text-cyan-400">code:</strong> {payload.code}
                </span>
                {payload.pgCode && (
                  <span>
                    <strong className="text-amber-400">SQLSTATE:</strong>{" "}
                    {payload.pgCode}
                  </span>
                )}
                {payload.constraint && (
                  <span>
                    <strong className="text-emerald-400">constraint:</strong>{" "}
                    {payload.constraint}
                  </span>
                )}
              </div>
              {payload.detail && (
                <p className="mt-2 break-words text-slate-400">
                  <strong className="text-slate-200">detail:</strong>{" "}
                  {payload.detail}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
