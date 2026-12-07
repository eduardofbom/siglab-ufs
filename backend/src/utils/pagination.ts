import type { PaginationMeta } from "../types/api";

export function buildPaginationMeta(
  page: number,
  pageSize: number,
  totalItems: number
): PaginationMeta {
  const safeTotal = Math.max(0, totalItems);
  const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / pageSize);
  return {
    page,
    pageSize,
    totalItems: safeTotal,
    totalPages,
  };
}
