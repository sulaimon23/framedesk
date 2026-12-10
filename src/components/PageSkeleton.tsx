import { DataTableSkeleton } from './data-table/DataTableSkeleton';

export function TableSkeleton({ rows = 6, columns = 5 }: { rows?: number; columns?: number }) {
  return <DataTableSkeleton rows={rows} columns={columns} />;
}

/** Full-page shell skeleton: top bar + toolbar + table. Reserves the same space as loaded content. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading page" className="flex-1">
      <div className="flex h-14 items-center justify-between border-b px-4 md:px-6">
        <div className="h-5 w-40 shimmer rounded" />
        <div className="h-8 w-24 shimmer rounded-md" />
      </div>
      <div className="space-y-4 p-4 md:p-6">
        <div className="flex gap-2">
          <div className="h-9 w-56 shimmer rounded-md" />
          <div className="h-9 w-28 shimmer rounded-md" />
        </div>
        <TableSkeleton />
      </div>
    </div>
  );
}
