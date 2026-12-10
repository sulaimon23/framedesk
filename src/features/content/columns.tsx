import { StatusBadge, type ColumnDef } from '@/components';
import { TitleCell, Updated } from './ContentCells';
import type { ContentItem } from './types';

export const contentColumns: ColumnDef<ContentItem>[] = [
  {
    id: 'title',
    header: 'Title',
    cell: (c) => <TitleCell item={c} />,
    className: 'max-w-0 w-full',
  },
  {
    id: 'type',
    header: 'Type',
    cell: (c) => <StatusBadge kind="type" value={c.type} />,
    hideBelow: 'lg',
  },
  {
    id: 'status',
    header: 'Status',
    cell: (c) => <StatusBadge kind="publication" value={c.publicationStatus} />,
  },
  {
    id: 'visibility',
    header: 'Visibility',
    cell: (c) => <StatusBadge kind="visibility" value={c.visibility} />,
    hideBelow: 'lg',
  },
  {
    id: 'processing',
    header: 'Processing',
    cell: (c) => <StatusBadge kind="processing" value={c.processingStatus} />,
    hideBelow: 'md',
  },
  {
    id: 'updated',
    header: 'Updated',
    cell: (c) => <Updated iso={c.updatedAt} />,
    hideBelow: 'md',
    className: 'whitespace-nowrap',
  },
];
