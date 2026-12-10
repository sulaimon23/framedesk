import { useState, type KeyboardEvent } from 'react';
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

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  isLoading,
  isFetching,
  error,
  emptyState,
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

  function activate(e: KeyboardEvent, row: T) {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onRowClick?.(row);
    }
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
      <div
        aria-busy={refetching}
        className={cn(
          'relative overflow-hidden rounded-lg border bg-card transition-opacity duration-150 ease-out',
          refetching && 'opacity-60',
        )}
      >
        {refetching && <ProgressBar />}
        {renderCard && (
          <ul className="divide-y md:hidden">
            {rows.map((row) => (
              <li
                key={rowKey(row)}
                className={cn(!firstLoadDone && 'row-enter', onRowClick && 'cursor-pointer')}
              >
                {renderCard(row)}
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
              {rows.map((row) => {
                const interactive = onRowClick
                  ? {
                      role: 'button' as const,
                      tabIndex: 0,
                      onClick: () => onRowClick(row),
                      onKeyDown: (e: KeyboardEvent) => activate(e, row),
                    }
                  : {};
                return (
                  <TableRow
                    key={rowKey(row)}
                    {...interactive}
                    className={cn(
                      'h-12 transition-colors duration-150 ease-out',
                      !firstLoadDone && 'row-enter',
                      onRowClick &&
                        'cursor-pointer outline-none focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset',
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
                );
              })}
            </TableBody>
          </Table>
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
