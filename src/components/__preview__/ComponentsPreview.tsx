import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  AppShell,
  DataTable,
  EmptyState,
  ErrorState,
  PageSkeleton,
  RoleSwitcher,
  SimulationPanel,
  StatusBadge,
  TopBar,
  WorkspaceSwitcher,
  type ColumnDef,
  type Role,
  type SimulationFlags,
} from '@/components';
import { formatRelative } from '@/lib/dates';

interface Item {
  id: string;
  title: string;
  status: string;
  visibility: string;
  type: string;
  updatedAt: string;
}

const WORKSPACES = [
  { id: 'w1', name: 'Northwind Media', slug: 'northwind' },
  { id: 'w2', name: 'Harbor Studio', slug: 'harbor' },
  { id: 'w3', name: 'Lumen Daily', slug: 'lumen' },
];

const STATUSES = ['PUBLISHED', 'DRAFT', 'PROCESSING', 'FAILED'];
const TYPES = ['ARTICLE', 'VIDEO'];
const ITEMS: Item[] = Array.from({ length: 10 }, (_, i) => ({
  id: `i${i}`,
  title: `Item ${i + 1}: Quarterly feature story`,
  status: STATUSES[i % 4] ?? 'DRAFT',
  visibility: i % 2 ? 'PRIVATE' : 'PUBLIC',
  type: TYPES[i % 2] ?? 'ARTICLE',
  updatedAt: new Date(Date.now() - i * 3_600_000 * 7).toISOString(),
}));

const COLUMNS: ColumnDef<Item>[] = [
  { id: 'title', header: 'Title', cell: (r) => <span className="font-medium">{r.title}</span> },
  {
    id: 'status',
    header: 'Status',
    cell: (r) => <StatusBadge kind="publication" value={r.status} />,
  },
  {
    id: 'visibility',
    header: 'Visibility',
    hideBelow: 'md',
    cell: (r) => <StatusBadge kind="visibility" value={r.visibility} />,
  },
  {
    id: 'type',
    header: 'Type',
    hideBelow: 'lg',
    cell: (r) => <StatusBadge kind="type" value={r.type} />,
  },
  {
    id: 'updated',
    header: 'Updated',
    hideBelow: 'md',
    cell: (r) => <span className="text-muted-foreground">{formatRelative(r.updatedAt)}</span>,
  },
];

const DEFAULT_FLAGS: SimulationFlags = {
  workspaceLatency: {},
  defaultLatencyMs: 0,
  rejectNextPublish: false,
  timeoutAfterCommit: false,
  partialThumbnail: false,
  failWorkspaceContent: false,
};

type Mode = 'rows' | 'loading' | 'fetching' | 'empty' | 'error';

export default function ComponentsPreview() {
  const [active, setActive] = useState('w1');
  const [role, setRole] = useState<Role>('OWNER');
  const [flags, setFlags] = useState(DEFAULT_FLAGS);
  const [mode, setMode] = useState<Mode>('rows');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showSkeleton, setShowSkeleton] = useState(false);

  if (showSkeleton) {
    return (
      <div>
        <Button className="m-2" onClick={() => setShowSkeleton(false)}>
          Back
        </Button>
        <PageSkeleton />
      </div>
    );
  }

  const rows = mode === 'empty' ? [] : mode === 'loading' || mode === 'error' ? undefined : ITEMS;

  return (
    <AppShell
      sidebar={
        <div className="flex h-full flex-col gap-4 py-4">
          <div className="px-4 text-sm font-semibold">FrameDesk</div>
          <WorkspaceSwitcher workspaces={WORKSPACES} activeId={active} onChange={setActive} />
          <div className="mt-auto pb-2">
            <RoleSwitcher role={role} onChange={setRole} />
          </div>
        </div>
      }
      topBar={
        <TopBar
          title="Components preview"
          breadcrumbs={[{ label: 'Workspace' }, { label: 'Preview' }]}
          actions={
            <SimulationPanel
              {...flags}
              workspaces={WORKSPACES}
              onChange={(p) => setFlags((f) => ({ ...f, ...p }))}
              onReset={() => setFlags(DEFAULT_FLAGS)}
            />
          }
        />
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          {(['rows', 'loading', 'fetching', 'empty', 'error'] as Mode[]).map((m) => (
            <Button
              key={m}
              size="sm"
              variant={mode === m ? 'default' : 'outline'}
              onClick={() => setMode(m)}
            >
              {m}
            </Button>
          ))}
          <Button size="sm" variant="outline" onClick={() => setShowSkeleton(true)}>
            PageSkeleton
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              toast.success('Published', { action: { label: 'Undo', onClick: () => undefined } })
            }
          >
            Toast
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {['PUBLISHED', 'DRAFT', 'PROCESSING', 'FAILED'].map((s) => (
            <StatusBadge key={s} kind="publication" value={s} />
          ))}
          <StatusBadge kind="unknown" value="" />
        </div>
        <DataTable
          caption="Preview content"
          columns={COLUMNS}
          rows={rows}
          rowKey={(r) => r.id}
          isLoading={mode === 'loading'}
          isFetching={mode === 'fetching'}
          error={
            mode === 'error'
              ? {
                  title: 'Could not load content',
                  description: 'Network error.',
                  onRetry: () => setMode('rows'),
                }
              : null
          }
          emptyState={
            <EmptyState
              title="No content yet"
              description="Create your first item to get started."
            />
          }
          onRowClick={(r) => toast(`Open ${r.title}`)}
          renderCard={(r) => (
            <div className="space-y-1 p-4">
              <div className="font-medium">{r.title}</div>
              <StatusBadge kind="publication" value={r.status} />
            </div>
          )}
          pagination={{
            page,
            pageSize,
            totalCount: 42,
            onPageChange: setPage,
            pageSizeOptions: [10, 20, 50],
            onPageSizeChange: setPageSize,
          }}
        />
        <ErrorState title="Standalone error" description="With retry." onRetry={() => undefined} />
      </div>
    </AppShell>
  );
}
