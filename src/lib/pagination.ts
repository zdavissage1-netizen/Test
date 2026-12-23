export const DEFAULT_MODELS_PAGE_SIZE = 100;

export interface PageResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  hasPrev: boolean;
  hasNext: boolean;
}

/** Slices a list into a clamped zero-indexed page with display bounds. */
export function paginateItems<T>(
  list: readonly T[],
  requestedPage: number,
  pageSize = DEFAULT_MODELS_PAGE_SIZE,
): PageResult<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.min(totalPages - 1, Math.max(0, Math.floor(requestedPage)));
  const start = page * safeSize;
  const end = Math.min(totalItems, start + safeSize);

  return {
    items: list.slice(start, end),
    page,
    pageSize: safeSize,
    totalItems,
    totalPages,
    startIndex: totalItems === 0 ? 0 : start + 1,
    endIndex: end,
    hasPrev: page > 0,
    hasNext: page < totalPages - 1,
  };
}

/** Finds the zero-indexed page that contains the matching item, or 0 if not found. */
export function pageOfIndex(index: number, pageSize = DEFAULT_MODELS_PAGE_SIZE): number {
  if (index < 0) return 0;
  return Math.floor(index / Math.max(1, Math.floor(pageSize)));
}
