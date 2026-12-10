import { cn } from '@/lib/utils';

export type StatusKind = 'publication' | 'processing' | 'visibility' | 'type' | 'unknown';

interface StatusBadgeProps {
  kind: StatusKind;
  value: string;
  className?: string;
}

const NEUTRAL = 'bg-muted text-muted-foreground';
const tone = {
  published: 'bg-status-published/10 text-status-published',
  draft: 'bg-status-draft/10 text-status-draft',
  processing: 'bg-status-processing/15 text-status-processing',
  failed: 'bg-status-failed/10 text-status-failed',
  unknown: 'bg-status-unknown/15 text-status-unknown',
};

function toneFor(kind: StatusKind, value: string): string {
  const v = value.toUpperCase();
  if (kind === 'unknown') return tone.unknown;
  if (kind === 'visibility' || kind === 'type') return NEUTRAL;
  if (v === 'PUBLISHED' || v === 'READY' || v === 'COMPLETE' || v === 'COMPLETED')
    return tone.published;
  if (v === 'DRAFT') return tone.draft;
  if (v === 'PROCESSING' || v === 'PENDING') return tone.processing;
  if (v === 'FAILED' || v === 'ERROR') return tone.failed;
  return NEUTRAL;
}

function humanize(value: string): string {
  const s = value.replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function StatusBadge({ kind, value, className }: StatusBadgeProps) {
  const isUnknown = kind === 'unknown';
  const isProcessing = !isUnknown && value.toUpperCase() === 'PROCESSING';
  const label = isUnknown ? 'Outcome unknown' : humanize(value);

  return (
    <span
      data-kind={kind}
      className={cn(
        'inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-xs font-medium whitespace-nowrap transition-colors duration-200 ease-out',
        toneFor(kind, value),
        className,
      )}
    >
      {isUnknown && (
        <span
          aria-hidden
          data-testid="unknown-ring"
          className="size-3 animate-spin rounded-full border-[1.5px] border-current border-t-transparent"
        />
      )}
      {isProcessing && (
        <span
          aria-hidden
          data-testid="pulse-dot"
          className="size-1.5 rounded-full bg-current"
          style={{ animation: 'status-pulse 1.4s ease-in-out infinite' }}
        />
      )}
      {label}
    </span>
  );
}
