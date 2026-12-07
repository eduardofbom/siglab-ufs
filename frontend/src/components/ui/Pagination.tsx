import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PaginationMeta } from "../../types/api";

interface PaginationProps {
  pagination: PaginationMeta;
  onPageChange: (nextPage: number) => void;
}

export function Pagination({ pagination, onPageChange }: PaginationProps) {
  const { page, pageSize, totalItems, totalPages } = pagination;
  if (totalItems === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
      <p className="tabular-nums">
        Mostrando <strong className="text-slate-900 dark:text-slate-100">{start}–{end}</strong> de{" "}
        <strong className="text-slate-900 dark:text-slate-100">{totalItems}</strong> registros
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </button>

        <span className="px-2 font-mono-tabular text-xs font-medium">
          {page} / {Math.max(1, totalPages)}
        </span>

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Próxima
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
