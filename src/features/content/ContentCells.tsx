import { Link } from 'react-router';
import { StatusBadge } from '@/components';
import { formatDate, formatRelative } from '@/lib/dates';
import { Thumbnail } from './Thumbnail';
import { contentHref, type ContentItem } from './types';

export function Updated({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={formatDate(iso)} className="text-sm text-muted-foreground">
      {formatRelative(iso)}
    </time>
  );
}

export function TitleCell({ item }: { item: ContentItem }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Thumbnail src={item.thumbnailUrl} className="h-9 w-16" />
      {/* The row's only focusable element: keyboard and screen reader users open the
          item here; mouse users can also click anywhere on the row. */}
      <Link
        to={contentHref(item)}
        className="truncate rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {item.title}
      </Link>
    </div>
  );
}

/** Mobile card. Phrasing content only: DataTable wraps it in a `<button>`. */
export function ContentCard({ item }: { item: ContentItem }) {
  return (
    <span className="flex min-h-11 gap-3 p-3">
      <Thumbnail src={item.thumbnailUrl} className="h-14 w-24" />
      <span className="block min-w-0 flex-1 space-y-1.5">
        <span className="block truncate text-sm font-medium">{item.title}</span>
        <span className="flex flex-wrap items-center gap-1.5">
          <StatusBadge kind="publication" value={item.publicationStatus} />
          {item.processingStatus !== 'READY' && (
            <StatusBadge kind="processing" value={item.processingStatus} />
          )}
          <StatusBadge kind="type" value={item.type} />
        </span>
        <span className="block">
          <Updated iso={item.updatedAt} />
        </span>
      </span>
    </span>
  );
}
