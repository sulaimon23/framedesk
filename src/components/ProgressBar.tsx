import { cn } from '@/lib/utils';

interface ProgressBarProps {
  className?: string;
  label?: string;
}

/** 2px indeterminate bar. Place inside a `relative` container. */
export function ProgressBar({ className, label = 'Loading' }: ProgressBarProps) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      data-testid="progress-bar"
      className={cn('absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-primary/15', className)}
    >
      <div className="h-full w-1/4 animate-progress rounded-full bg-primary" />
    </div>
  );
}
