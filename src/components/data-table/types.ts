import type { ReactNode } from 'react';

export interface ColumnDef<T> {
  id: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
  /** Hide the column below this breakpoint. */
  hideBelow?: 'md' | 'lg';
}

export interface PaginationProps {
  /** 1-based page index. */
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  /** First load, no rows yet: skeleton rows. */
  isLoading: boolean;
  /** Refresh in progress with rows present: rows dimmed, progress bar, aria-busy. */
  isFetching: boolean;
  /** Shown instead of rows only when there are no rows to keep. */
  error?: { title: string; description?: string; onRetry?: () => void } | null;
  emptyState: ReactNode;
  /**
   * A refresh failed while older rows are on screen: the rows stay, dimmed (they may
   * not match the current query), under a persistent banner with a retry.
   */
  stale?: { message: string; onRetry: () => void } | null;
  /**
   * Mouse convenience for whole-row clicks; the row is not focusable. A cell must render
   * a real link for keyboard and screen reader users. Mobile cards are wrapped in a
   * button that calls this.
   */
  onRowClick?: (row: T) => void;
  /** Rendered below `md` instead of the table. Must not contain interactive elements. */
  renderCard?: (row: T) => ReactNode;
  pagination?: PaginationProps;
  caption?: string;
}

export function hideClass(hideBelow?: 'md' | 'lg'): string {
  if (hideBelow === 'md') return 'hidden md:table-cell';
  if (hideBelow === 'lg') return 'hidden lg:table-cell';
  return '';
}

export function paginationLabel(page: number, pageSize: number, totalCount: number): string {
  const start = (page - 1) * pageSize + 1;
  if (totalCount === 0 || start > totalCount) return `Showing 0 of ${totalCount}`;
  const end = Math.min(page * pageSize, totalCount);
  return `Showing ${start}–${end} of ${totalCount}`;
}
