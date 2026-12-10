import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { NetworkStatus } from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import { motion } from 'motion/react';
import { FileVideo, SearchX, SkipBack } from 'lucide-react';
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
import { PAGE_SIZES, contentHref, readContent } from './types';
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
 *  2. The route wrapper below is keyed by `workspaceId` (the single remount point; the
 *     page itself carries no key so a test can catch this one being removed), so
 *     switching remounts the whole subtree. `useQuery` keeps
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
      <ContentListPage workspaceId={workspace.id} />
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

  // A load for the current variables failed outright (partial errors, e.g. failed
  // thumbnails, come with `data` and are not this) while an older result exists.
  const refreshFailed = !!error && !data && !!previousData && !loading;
  const previous = previousData?.workspaceContent;

  // Keep the last rows on screen (dimmed) while new variables load. Safe because this
  // component instance never outlives its workspace (see ContentListRoute). If that load
  // fails, the old rows stay dimmed under a persistent "couldn't refresh" banner; if the
  // old result was empty, the full error state shows instead of a misleading "No
  // results" for a query that never answered.
  let result = (data ?? previousData)?.workspaceContent;
  if (refreshFailed) result = previous && previous.items.length > 0 ? previous : undefined;
  const rows = useMemo(() => result?.items.map((i) => readContent(i)), [result]);
  const isLoading = loading && !rows;
  const isFetching =
    !!rows &&
    (loading ||
      networkStatus === NetworkStatus.refetch ||
      networkStatus === NetworkStatus.setVariables);
  const retry = () => void refetch().catch(() => undefined);

  // The URL asks for a page past the end (an old link, or items removed since).
  const totalCount = data?.workspaceContent.totalCount;
  const pageCount = totalCount === undefined ? undefined : Math.ceil(totalCount / params.pageSize);
  const outOfRange = pageCount !== undefined && params.page > Math.max(1, pageCount);

  const filtered = activeFilterCount > 0;
  const emptyState = outOfRange ? (
    <EmptyState
      icon={<SkipBack />}
      title="This page is out of range"
      description={`Page ${params.page} doesn't exist for these results.`}
      action={
        <Button variant="outline" size="sm" onClick={() => setPage(1)}>
          Go to first page
        </Button>
      }
    />
  ) : filtered ? (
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
                  onRetry: retry,
                }
              : null
          }
          stale={
            refreshFailed
              ? {
                  message: "Couldn't refresh the list. Showing the previous results.",
                  onRetry: retry,
                }
              : null
          }
          emptyState={emptyState}
          onRowClick={(r) => navigate(contentHref(r))}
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
