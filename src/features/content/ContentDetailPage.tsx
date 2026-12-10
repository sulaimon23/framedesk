import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { useApolloClient, useQuery } from '@apollo/client/react';
import { AlertTriangle, FileQuestion, ImageOff, Pencil, RotateCw, X } from 'lucide-react';
import { EmptyState, ErrorState, StatusBadge } from '@/components';
import { Button } from '@/components/ui/button';
import { GetContentDocument } from '@/graphql/generated/graphql';
import { Can, usePermissions } from '@/features/permissions';
import { PageHeader } from '@/features/layout/PageHeader';
import { useCurrentWorkspace } from '@/features/workspaces/WorkspaceContext';
import { formatDate, formatRelative } from '@/lib/dates';
import { errorMessage, getErrorCode } from '@/lib/errors';
import { EditMetadataDialog } from './EditMetadataDialog';
import { OutcomeUnknownPanel, PublicationBadge, PublishButton } from './PublishControls';
import { Thumbnail } from './Thumbnail';
import { readContent, type ContentItem } from './types';
import { usePublishContent } from './usePublishContent';

/**
 * Keyed by workspace + item so per-item state (the publish state machine and its
 * pending idempotency key) can never carry over to a different item.
 */
export function ContentDetailRoute() {
  const { workspace } = useCurrentWorkspace();
  const { contentId = '' } = useParams();
  return <ContentDetailPage key={`${workspace.id}/${contentId}`} contentId={contentId} />;
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading content" className="space-y-6">
      <div className="aspect-video w-full max-w-2xl shimmer rounded-lg" />
      <div className="space-y-2">
        <div className="h-6 w-64 shimmer rounded" />
        <div className="h-4 w-96 max-w-full shimmer rounded" />
      </div>
      <div className="grid max-w-2xl grid-cols-2 gap-4 sm:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-10 shimmer rounded" />
        ))}
      </div>
    </div>
  );
}

export function ContentDetailPage({ contentId }: { contentId: string }) {
  const { workspace } = useCurrentWorkspace();
  const listHref = `/w/${workspace.id}`;

  const client = useApolloClient();
  const variables = useMemo(
    () => ({ workspaceId: workspace.id, id: contentId }),
    [workspace.id, contentId],
  );

  // cache-and-network: a cached item (e.g. opened from the list, or revisited) renders
  // immediately and is then revalidated, so a status that changed elsewhere (or a write
  // whose confirmation we never saw) shows up without a manual reload.
  // errorPolicy 'all' (client default): a field-level error still gives us the item.
  // An id from another workspace resolves to `content: null` (workspace isolation).
  const { data, previousData, loading, error, refetch } = useQuery(GetContentDocument, {
    variables,
    fetchPolicy: 'cache-and-network',
  });
  // A failed revalidation leaves `data` empty; keep showing what we had.
  const current = data ?? previousData;
  const content = readContent(current?.content);
  const refreshFailed = !!error && !data && !!previousData;
  const [dismissedError, setDismissedError] = useState<unknown>(null);

  // "Check status" / "Reload latest": a one-off network read whose result lands in the
  // cache (so this page updates through the watched query) but whose failure does not
  // touch the watched query. A refetch() failure would put the page itself into an error
  // state and unmount the item, and with it the Outcome unknown panel.
  const reloadContent = useCallback(async () => {
    const result = await client.query({
      query: GetContentDocument,
      variables,
      fetchPolicy: 'network-only',
    });
    if (!result.data && result.error) throw result.error;
    return readContent(result.data?.content);
  }, [client, variables]);

  const breadcrumbs = [{ label: workspace.name, href: listHref }];

  if (!current && loading) {
    return (
      <>
        <PageHeader title="Loading…" breadcrumbs={breadcrumbs} />
        <DetailSkeleton />
      </>
    );
  }
  if (!current) {
    return (
      <>
        <PageHeader title="Content" breadcrumbs={breadcrumbs} />
        <ErrorState
          title="Couldn't load this item"
          description={errorMessage(getErrorCode(error))}
          onRetry={() => void refetch().catch(() => undefined)}
          retrying={loading}
        />
      </>
    );
  }
  if (!content) {
    return (
      <>
        <PageHeader title="Not found" breadcrumbs={breadcrumbs} />
        <EmptyState
          icon={<FileQuestion />}
          title="Content not found in this workspace"
          description="It may have been removed, or it belongs to a different workspace."
          action={
            <Button asChild variant="outline" size="sm">
              <Link to={listHref}>Back to {workspace.name}</Link>
            </Button>
          }
        />
      </>
    );
  }

  return (
    <ContentDetail
      content={content}
      // Partial response: we have the item, but some field resolvers failed. Today the
      // only nullable field that can fail is the thumbnail.
      partial={!!error && !!data}
      refreshError={
        refreshFailed && dismissedError !== error
          ? {
              onRetry: () => void refetch().catch(() => undefined),
              onDismiss: () => setDismissedError(error),
            }
          : null
      }
      breadcrumbs={breadcrumbs}
      reloadContent={reloadContent}
    />
  );
}

function MetaItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

/** Inline, dismissible: the item is still on screen, just possibly out of date. */
function RefreshErrorBanner({
  onRetry,
  onDismiss,
}: {
  onRetry: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-lg border border-status-failed/30 bg-status-failed/10 p-3 text-sm"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle aria-hidden className="size-4 shrink-0 text-status-failed" />
        <p>Couldn&apos;t refresh this item. You&apos;re seeing the last version we loaded.</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="min-h-11 active:scale-[0.98] md:min-h-8"
        >
          <RotateCw /> Try again
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Dismiss"
          onClick={onDismiss}
          className="size-11 md:size-8"
        >
          <X />
        </Button>
      </div>
    </div>
  );
}

function ContentDetail({
  content,
  partial,
  refreshError,
  breadcrumbs,
  reloadContent,
}: {
  content: ContentItem;
  partial: boolean;
  refreshError: { onRetry: () => void; onDismiss: () => void } | null;
  breadcrumbs: { label: string; href?: string }[];
  reloadContent: () => Promise<ContentItem | null | undefined>;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const { refetch: refetchPermissions } = usePermissions(content.workspaceId);
  const publish = usePublishContent(content, { reloadContent });

  return (
    <>
      <PageHeader
        title={content.title}
        breadcrumbs={[...breadcrumbs, { label: content.title }]}
        actions={
          <>
            <Can capability="edit">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditOpen(true)}
                className="min-h-11 active:scale-[0.98] md:min-h-8"
              >
                <Pencil /> Edit
              </Button>
            </Can>
            {/* Scenario D: the reason publishing is blocked sits right next to the button. */}
            {content.processingStatus !== 'READY' && (
              <StatusBadge kind="processing" value={content.processingStatus} />
            )}
            <PublishButton publish={publish} />
          </>
        }
      />

      <div className="max-w-3xl space-y-6">
        {refreshError && <RefreshErrorBanner {...refreshError} />}
        <OutcomeUnknownPanel publish={publish} />

        <div className="space-y-2">
          <Thumbnail
            src={content.thumbnailUrl}
            large
            className="aspect-video w-full max-w-2xl rounded-lg"
          />
          {partial && (
            <p role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ImageOff aria-hidden className="size-3.5" />
              Some details couldn&apos;t be loaded. The thumbnail is unavailable right now.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <h2 className="text-base font-semibold">{content.title}</h2>
          {content.description ? (
            <p className="text-sm text-muted-foreground">{content.description}</p>
          ) : (
            <p className="text-sm text-muted-foreground italic">No description</p>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-lg border p-4 sm:grid-cols-3">
          <MetaItem label="Publication">
            <PublicationBadge content={content} publish={publish} />
          </MetaItem>
          <MetaItem label="Processing">
            <StatusBadge kind="processing" value={content.processingStatus} />
          </MetaItem>
          <MetaItem label="Visibility">
            <StatusBadge kind="visibility" value={content.visibility} />
          </MetaItem>
          <MetaItem label="Type">
            <StatusBadge kind="type" value={content.type} />
          </MetaItem>
          <MetaItem label="Last updated">
            <time dateTime={content.updatedAt} title={formatDate(content.updatedAt)}>
              {formatRelative(content.updatedAt)}
            </time>
          </MetaItem>
        </dl>
      </div>

      <EditMetadataDialog
        content={content}
        open={editOpen}
        onOpenChange={setEditOpen}
        reloadContent={reloadContent}
        onForbidden={refetchPermissions}
      />
    </>
  );
}
