import { useId } from 'react';
import { AlertTriangle, Check, EyeOff, Loader2, RefreshCw, RotateCw, Send } from 'lucide-react';
import { StatusBadge } from '@/components';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { ContentItem } from './types';
import type { PublishController } from './usePublishContent';

/**
 * Publish / Unpublish button driven by `usePublishContent`.
 *
 * When unavailable it uses `aria-disabled` rather than `disabled`: the button stays
 * focusable, so the tooltip opens on hover *and* keyboard focus, and the reason is also
 * exposed to screen readers through `aria-describedby`.
 */
export function PublishButton({ publish }: { publish: PublishController }) {
  const { state, action, disabledReason, start } = publish;
  const reasonId = useId();
  const pending = state.status === 'pending';
  const success = state.status === 'success';
  const inert = !!disabledReason || success;

  let label: string;
  let icon;
  if (pending) {
    label = state.action === 'publish' ? 'Publishing…' : 'Unpublishing…';
    icon = <Loader2 className="animate-spin" />;
  } else if (success) {
    label = state.action === 'publish' ? 'Published' : 'Unpublished';
    icon = <Check />;
  } else if (action === 'publish') {
    label = 'Publish';
    icon = <Send />;
  } else {
    label = 'Unpublish';
    icon = <EyeOff />;
  }

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant={action === 'publish' && !success ? 'default' : 'outline'}
            size="sm"
            aria-disabled={inert || undefined}
            aria-describedby={disabledReason ? reasonId : undefined}
            onClick={() => {
              if (!inert) start();
            }}
            className={cn(
              'min-h-11 active:scale-[0.98] md:min-h-8',
              inert && 'cursor-not-allowed opacity-50 active:scale-100',
              success && 'text-status-published opacity-100',
            )}
          >
            {icon}
            {label}
          </Button>
        </TooltipTrigger>
        {disabledReason && !pending && <TooltipContent>{disabledReason}</TooltipContent>}
      </Tooltip>
      {disabledReason && (
        <span id={reasonId} className="sr-only">
          {disabledReason}
        </span>
      )}
    </>
  );
}

/** The publication badge, replaced by "Outcome unknown" while we lack a confirmation. */
export function PublicationBadge({
  content,
  publish,
}: {
  content: ContentItem;
  publish: PublishController;
}) {
  if (publish.state.status === 'unknown') return <StatusBadge kind="unknown" value="unknown" />;
  return <StatusBadge kind="publication" value={content.publicationStatus} />;
}

/**
 * Scenario C. The request timed out after the server may have committed it. We say
 * exactly that, offer to check, and offer a retry that is safe because it re-sends the
 * same idempotency key (the server replays the stored result instead of writing again).
 * The live region is always mounted so the panel's arrival is announced.
 */
export function OutcomeUnknownPanel({ publish }: { publish: PublishController }) {
  const { state, checking, checkStatus, retrySafely } = publish;
  return (
    <div aria-live="polite">
      {state.status === 'unknown' && (
        <div
          role="region"
          aria-label="Outcome unknown"
          className="flex flex-col gap-3 rounded-lg border border-status-unknown/30 bg-status-unknown/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex gap-2.5">
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-status-unknown" />
            <div className="space-y-0.5 text-sm">
              <p className="font-medium">
                We didn&apos;t get a confirmation. The change may or may not have been applied.
              </p>
              <p className="text-muted-foreground">
                Check the current status, or retry safely: a retry can&apos;t apply the change
                twice.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void checkStatus()}
              disabled={checking}
              className="min-h-11 active:scale-[0.98] md:min-h-8"
            >
              {checking ? <Loader2 className="animate-spin" /> : <RefreshCw />}
              Check status
            </Button>
            <Button
              size="sm"
              onClick={retrySafely}
              disabled={checking}
              className="min-h-11 active:scale-[0.98] md:min-h-8"
            >
              <RotateCw /> Retry safely
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
