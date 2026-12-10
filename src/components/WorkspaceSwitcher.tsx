import { useId, useRef, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { indicatorSpring, useReducedMotionSafe } from '@/lib/motion';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
}

interface WorkspaceSwitcherProps {
  workspaces: Workspace[];
  activeId: string;
  onChange: (id: string) => void;
  loading?: boolean;
}

/**
 * One Tab stop for the whole list (roving tabindex): Tab lands on the active workspace,
 * arrows / Home / End move between workspaces, Enter or Space switches.
 */
export function WorkspaceSwitcher({
  workspaces,
  activeId,
  onChange,
  loading,
}: WorkspaceSwitcherProps) {
  const reduced = useReducedMotionSafe();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // Per instance, so the desktop sidebar and the mobile sheet never share an indicator.
  const layoutId = `workspace-indicator-${useId()}`;

  if (loading && workspaces.length === 0) {
    return (
      <div aria-busy="true" aria-label="Loading workspaces" className="space-y-1 px-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-11 shimmer rounded-md md:h-9" />
        ))}
      </div>
    );
  }

  const activeIndex = workspaces.findIndex((w) => w.id === activeId);
  const tabStop = activeIndex >= 0 ? activeIndex : 0;

  function onKeyDown(e: KeyboardEvent, index: number) {
    const n = workspaces.length;
    let next = -1;
    if (e.key === 'ArrowDown') next = (index + 1) % n;
    else if (e.key === 'ArrowUp') next = (index - 1 + n) % n;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = n - 1;
    if (next >= 0) {
      e.preventDefault();
      refs.current[next]?.focus();
    }
  }

  return (
    <nav aria-label="Workspaces" aria-busy={loading || undefined}>
      <ul className="space-y-0.5 px-2">
        {workspaces.map((w, i) => {
          const active = w.id === activeId;
          return (
            <li key={w.id}>
              <button
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                aria-current={active ? 'page' : undefined}
                tabIndex={i === tabStop ? 0 : -1}
                onClick={() => onChange(w.id)}
                onKeyDown={(e) => onKeyDown(e, i)}
                className={cn(
                  'relative flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm transition-colors duration-150 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 md:min-h-9',
                  active
                    ? 'font-medium text-sidebar-accent-foreground'
                    : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground',
                )}
              >
                {active && (
                  <motion.span
                    layoutId={layoutId}
                    aria-hidden
                    transition={reduced ? { duration: 0 } : indicatorSpring}
                    className="absolute inset-0 rounded-md bg-sidebar-accent"
                  >
                    <span className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-primary" />
                  </motion.span>
                )}
                <span className="relative flex size-5 shrink-0 items-center justify-center rounded bg-primary/10 text-[10px] font-semibold text-primary uppercase">
                  {w.name.charAt(0)}
                </span>
                <span className="relative truncate">{w.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
