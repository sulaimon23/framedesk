import { useState, type MouseEvent } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { ErrorState } from '../ErrorState';
import { ProgressBar } from '../ProgressBar';
import { DataTablePagination } from './DataTablePagination';
import { DataTableSkeleton } from './DataTableSkeleton';
import { hideClass, type DataTableProps } from './types';

const INTERACTIVE = 'a, button, input, select, textarea, [role="button"]';

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  isLoading,
  isFetching,
  error,
  emptyState,
  stale,
  onRowClick,
  renderCard,
  pagination,
  caption,
}: DataTableProps<T>) {
  const hasRows = !!rows && rows.length > 0;

  // Animate rows in on first load only: once a refetch starts with rows kept, stop;
  // when we drop back to the skeleton, re-arm.
  const [firstLoadDone, setFirstLoadDone] = useState(false);
  if (!firstLoadDone && hasRows && isFetching) setFirstLoadDone(true);
  if (firstLoadDone && isLoading) setFirstLoadDone(false);

  const refetching = hasRows && isFetching;
  const isStale = hasRows && !!stale;

  // Mouse-only convenience: the whole row is a click target. Keyboard and screen reader
  // users get a real link inside the row (rendered by a column's cell), so the row itself
  // is neither focusable nor given a role. Clicks on that link (or any other control) are
  // left to it, so one click never navigates twice.
  function onRowMouseClick(e: MouseEvent, row: T) {
    if ((e.target as Element).closest(INTERACTIVE)) return;
    onRowClick?.(row);
  }

  let body;
  if (isLoading && !hasRows) {
    body = <DataTableSkeleton columns={columns} />;
  } else if (error && !hasRows) {
    body = (
      <div className="rounded-lg border">
        <ErrorState
          title={error.title}
          description={error.description}
          onRetry={error.onRetry}
          retrying={isFetching}
        />
      </div>
    );
  } else if (!hasRows) {
    body = <div className="rounded-lg border">{emptyState}</div>;
  } else {
    body = (
      <div className="space-y-3">
        {isStale && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-failed/30 bg-status-failed/10 px-3 py-2 text-sm"
          >
            <p className="flex items-center gap-2">
              <AlertTriangle aria-hidden className="size-4 shrink-0 text-status-failed" />
              {stale.message}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={stale.onRetry}
              disabled={isFetching}
              className="min-h-11 active:scale-[0.98] md:min-h-8"
            >
              <RotateCw /> Try again
            </Button>
          </div>
        )}
        <div
          aria-busy={refetching}
          data-stale={isStale || undefined}
          className={cn(
            'relative overflow-hidden rounded-lg border bg-card transition-opacity duration-150 ease-out',
            (refetching || isStale) && 'opacity-60',
          )}
        >
          {refetching && <ProgressBar />}
          {renderCard && (
            <ul className="divide-y md:hidden">
              {rows.map((row) => (
                <li key={rowKey(row)} className={cn(!firstLoadDone && 'row-enter')}>
                  {onRowClick ? (
                    <button
                      type="button"
                      onClick={() => onRowClick(row)}
                      className="block w-full text-left transition-colors duration-150 ease-out outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                    >
                      {renderCard(row)}
                    </button>
                  ) : (
                    renderCard(row)
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className={cn(renderCard && 'hidden md:block')}>
            <Table>
              {caption && <TableCaption className="sr-only">{caption}</TableCaption>}
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {columns.map((c) => (
                    <TableHead
                      key={c.id}
                      scope="col"
                      className={cn(
                        'px-4 text-xs font-medium text-muted-foreground',
                        hideClass(c.hideBelow),
                        c.headerClassName,
                      )}
                    >
                      {c.header}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow
                    key={rowKey(row)}
                    onClick={onRowClick ? (e) => onRowMouseClick(e, row) : undefined}
                    className={cn(
                      'h-12 transition-colors duration-150 ease-out',
                      !firstLoadDone && 'row-enter',
                      onRowClick && 'cursor-pointer',
                    )}
                  >
                    {columns.map((c) => (
                      <TableCell
                        key={c.id}
                        className={cn('px-4', hideClass(c.hideBelow), c.className)}
                      >
                        {c.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {body}
      {pagination && <DataTablePagination {...pagination} />}
    </div>
  );
}
