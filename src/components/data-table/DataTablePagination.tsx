import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { paginationLabel, type PaginationProps } from './types';

export function DataTablePagination({
  page,
  pageSize,
  totalCount,
  onPageChange,
  pageSizeOptions,
  onPageSizeChange,
}: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p aria-live="polite" className="text-muted-foreground">
        {paginationLabel(page, pageSize, totalCount)}
      </p>
      <div className="flex items-center gap-3">
        {pageSizeOptions && onPageSizeChange && (
          <div className="flex items-center gap-2">
            <span id="page-size-label" className="hidden text-muted-foreground sm:inline">
              Rows per page
            </span>
            <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
              <SelectTrigger
                size="sm"
                aria-labelledby="page-size-label"
                aria-label="Rows per page"
                className="min-h-11 w-[72px] md:min-h-8"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((o) => (
                  <SelectItem key={o} value={String(o)}>
                    {o}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            className="min-h-11 active:scale-[0.98] md:min-h-8"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft /> Prev
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="min-h-11 active:scale-[0.98] md:min-h-8"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
          >
            Next <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
