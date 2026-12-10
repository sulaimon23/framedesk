import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { NetworkStatus } from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import { motion } from 'motion/react';
import { FileVideo, SearchX } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, EmptyState } from '@/components';
import { Button } from '@/components/ui/button';
import { GetWorkspaceContentDocument, type ContentFilter } from '@/graphql/generated/graphql';
import { PageHeader } from '@/features/layout/PageHeader';
import { useCurrentWorkspace } from '@/features/workspaces/WorkspaceContext';
import { errorMessage, getErrorCode } from '@/lib/errors';
import { duration, easeOut, useReducedMotionSafe } from '@/lib/motion';
import { contentColumns } from './columns';
import { ContentCard } from './ContentCells';
import { ContentFilters } from './ContentFilters';
import { PAGE_SIZES, readContent } from './types';
import { useContentQueryParams, type ContentQueryParams } from './useContentQueryParams';

function toFilter(p: ContentQueryParams): ContentFilter | undefined {
  const filter: ContentFilter = {};
  if (p.q) filter.search = p.q;
  if (p.type) filter.type = p.type;
  if (p.status) filter.status = p.status;
  if (p.visibility) filter.visibility = p.visibility;
  return Object.keys(filter).length > 0 ? filter : undefined;
}

/**
 * Route element for `/w/:workspaceId`.
 *
 * Scenario A (fast workspace switching must never show WS-A rows under WS-B) is
 * defended in three independent layers:
 *  1. Apollo keys `workspaceContent` results by its arguments (`keyArgs` in apollo.ts),
 *     so a late WS-A response is written under WS-A's cache key and can never satisfy
 *     WS-B's query.
 *  2. The page is keyed by `workspaceId`, so switching remounts it. `useQuery` keeps
 *     `previousData` per hook instance; a fresh instance has none, so WS-A rows cannot
 *     be shown as "stale while loading" under WS-B. (Within one workspace we *do* want
 *     previousData: filters/pages keep the old rows dimmed while refetching.)
 *  3. On unmount Apollo unsubscribes; the link (mock here, fetch+AbortController in
 *     production) drops the in-flight result.
 *
 * The cross-fade is enter-only on purpose: an `AnimatePresence` exit would keep the
 * old WS-A subtree mounted (with its live query) during the exit and could paint a
 * late WS-A response, which is exactly the bug layer 2 prevents.
 */
export function ContentListRoute() {
  const { workspace } = useCurrentWorkspace();
  const reduced = useReducedMotionSafe();
  return (
    <motion.div
      key={workspace.id}
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: duration.base, ease: easeOut }}
    >
      <ContentListPage key={workspace.id} workspaceId={workspace.id} />
    </motion.div>
  );
}

export function ContentListPage({ workspaceId }: { workspaceId: string }) {
  const { workspace } = useCurrentWorkspace();
  const navigate = useNavigate();
  const { params, activeFilterCount, setFilter, setPage, setPageSize, clear } =
    useContentQueryParams();
  const filter = useMemo(() => toFilter(params), [params]);

  const { data, previousData, loading, error, networkStatus, refetch } = useQuery(
    GetWorkspaceContentDocument,
    {
      variables: { workspaceId, filter, page: params.page, pageSize: params.pageSize },
      fetchPolicy: 'cache-and-network',
      notifyOnNetworkStatusChange: true,
    },
  );

  // Keep the last rows on screen (dimmed) while new variables load. Safe because this
  // component instance never outlives its workspace (see ContentListRoute).
  const result = (data ?? previousData)?.workspaceContent;
  const rows = useMemo(() => result?.items.map((i) => readContent(i)), [result]);
  const isLoading = loading && !rows;
  const isFetching =
    !!rows &&
    (loading ||
      networkStatus === NetworkStatus.refetch ||
      networkStatus === NetworkStatus.setVariables);

  // A refresh failed outright while older rows are on screen: keep the rows (DataTable
  // ignores `error` when it has rows) and say so once. Partial errors (rows present but,
  // say, thumbnails failed) are not refresh failures and render inline instead.
  const refreshFailed = !!error && !data && !!previousData && !loading;
  useEffect(() => {
    if (refreshFailed) {
      toast.error("Couldn't refresh the list", { description: errorMessage(getErrorCode(error)) });
    }
  }, [refreshFailed, error]);

  const filtered = activeFilterCount > 0;
  const emptyState = filtered ? (
    <EmptyState
      icon={<SearchX />}
      title="No results"
      description="No content matches these filters."
      action={
        <Button variant="outline" size="sm" onClick={clear}>
          Clear filters
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={<FileVideo />}
      title="No content yet"
      description="Content added to this workspace will appear here."
    />
  );

  return (
    <>
      <PageHeader title="Content" breadcrumbs={[{ label: workspace.name }]} />
      <div className="space-y-4">
        <ContentFilters
          params={params}
          activeFilterCount={activeFilterCount}
          onChange={setFilter}
          onClear={clear}
        />
        <DataTable
          caption={`Content in ${workspace.name}`}
          columns={contentColumns}
          rows={rows}
          rowKey={(r) => r.id}
          isLoading={isLoading}
          isFetching={isFetching}
          error={
            error && !rows
              ? {
                  title: "Couldn't load content",
                  description: errorMessage(getErrorCode(error)),
                  onRetry: () => void refetch().catch(() => undefined),
                }
              : null
          }
          emptyState={emptyState}
          onRowClick={(r) => navigate(`/w/${workspaceId}/content/${r.id}`)}
          renderCard={(r) => <ContentCard item={r} />}
          pagination={
            result
              ? {
                  page: params.page,
                  pageSize: params.pageSize,
                  totalCount: result.totalCount,
                  onPageChange: setPage,
                  pageSizeOptions: [...PAGE_SIZES],
                  onPageSizeChange: setPageSize,
                }
              : undefined
          }
        />
      </div>
    </>
  );
}
