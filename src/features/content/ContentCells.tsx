import { StatusBadge } from '@/components';
import { formatDate, formatRelative } from '@/lib/dates';
import { Thumbnail } from './Thumbnail';
import type { ContentItem } from './types';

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
      {/* Styled as a link; the whole row is the single interactive element (no nested controls). */}
      <span className="truncate font-medium underline-offset-4 hover:underline">{item.title}</span>
    </div>
  );
}

export function ContentCard({ item }: { item: ContentItem }) {
  return (
    <div className="flex min-h-11 gap-3 p-3">
      <Thumbnail src={item.thumbnailUrl} className="h-14 w-24" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="truncate text-sm font-medium">{item.title}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge kind="publication" value={item.publicationStatus} />
          {item.processingStatus !== 'READY' && (
            <StatusBadge kind="processing" value={item.processingStatus} />
          )}
          <StatusBadge kind="type" value={item.type} />
        </div>
        <Updated iso={item.updatedAt} />
      </div>
    </div>
  );
}
