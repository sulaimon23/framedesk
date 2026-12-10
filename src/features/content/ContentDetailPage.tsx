import { useCallback, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { FileQuestion, ImageOff, Pencil } from 'lucide-react';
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

  // errorPolicy 'all' (client default): a field-level error still gives us the item.
  // An id from another workspace resolves to `content: null` (workspace isolation).
  const { data, loading, error, refetch } = useQuery(GetContentDocument, {
    variables: { workspaceId: workspace.id, id: contentId },
    fetchPolicy: 'cache-first',
  });
  const content = readContent(data?.content);

  const reloadContent = useCallback(async () => {
    const result = await refetch();
    if (!result.data && result.error) throw result.error;
    return readContent(result.data?.content);
  }, [refetch]);

  const breadcrumbs = [{ label: workspace.name, href: listHref }];

  if (!data && loading) {
    return (
      <>
        <PageHeader title="Loading…" breadcrumbs={breadcrumbs} />
        <DetailSkeleton />
      </>
    );
  }
  if (!data) {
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
      partial={!!error}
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

function ContentDetail({
  content,
  partial,
  breadcrumbs,
  reloadContent,
}: {
  content: ContentItem;
  partial: boolean;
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
