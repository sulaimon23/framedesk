import type { ReactNode } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { hideClass } from './types';

interface SkeletonColumn {
  id: string;
  header?: ReactNode;
  className?: string;
  headerClassName?: string;
  hideBelow?: 'md' | 'lg';
}

interface DataTableSkeletonProps {
  rows?: number;
  /** Column count, or the real column defs so headers and widths match. */
  columns: number | SkeletonColumn[];
}

const WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-1/3', 'w-3/5'];

export function DataTableSkeleton({ rows = 6, columns }: DataTableSkeletonProps) {
  const cols: SkeletonColumn[] =
    typeof columns === 'number'
      ? Array.from({ length: columns }, (_, i) => ({ id: `c${i}` }))
      : columns;
  return (
    <div aria-busy="true" data-testid="table-skeleton" className="relative rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {cols.map((c) => (
              <TableHead
                key={c.id}
                className={cn(
                  'text-xs font-medium text-muted-foreground',
                  hideClass(c.hideBelow),
                  c.headerClassName,
                )}
              >
                {c.header ?? <div className="h-3 w-16 shimmer rounded" />}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }, (_, r) => (
            <TableRow key={r} data-testid="skeleton-row" className="h-12 hover:bg-transparent">
              {cols.map((c, i) => (
                <TableCell key={c.id} className={cn(hideClass(c.hideBelow), c.className)}>
                  <div className={cn('h-4 shimmer rounded', WIDTHS[(r + i) % WIDTHS.length])} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
