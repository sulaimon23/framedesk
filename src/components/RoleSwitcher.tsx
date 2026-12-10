import { useId, useRef, type KeyboardEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Role = 'OWNER' | 'EDITOR' | 'VIEWER';
const ROLES: Role[] = ['OWNER', 'EDITOR', 'VIEWER'];
const LABELS: Record<Role, string> = { OWNER: 'Owner', EDITOR: 'Editor', VIEWER: 'Viewer' };

interface RoleSwitcherProps {
  role: Role;
  onChange: (role: Role) => void;
  disabled?: boolean;
  pending?: boolean;
}

/**
 * While disabled or pending the radios use `aria-disabled` and ignore input instead of
 * native `disabled`: a natively disabled button drops keyboard focus, so a keyboard user
 * who just picked a role would be thrown back to <body> while the change is saved.
 * Label ids come from `useId`, so several instances (desktop sidebar + mobile sheet) can
 * coexist without duplicate ids.
 */
export function RoleSwitcher({ role, onChange, disabled, pending }: RoleSwitcherProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const labelId = useId();
  const inert = !!(disabled || pending);

  function onKeyDown(e: KeyboardEvent, index: number) {
    const n = ROLES.length;
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % n;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (index - 1 + n) % n;
    if (next < 0) return;
    e.preventDefault();
    if (inert) return;
    refs.current[next]?.focus();
    onChange(ROLES[next] as Role);
  }

  return (
    <div className="space-y-1.5 px-3">
      <div className="flex items-center justify-between">
        <span id={labelId} className="text-xs font-medium text-muted-foreground">
          Simulated role
        </span>
        {pending && <Loader2 aria-label="Switching role" className="size-3 animate-spin" />}
      </div>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-busy={pending || undefined}
        aria-disabled={inert || undefined}
        className="grid grid-cols-3 gap-0.5 rounded-lg bg-muted p-0.5"
      >
        {ROLES.map((r, i) => {
          const checked = r === role;
          return (
            <button
              key={r}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-disabled={inert || undefined}
              tabIndex={checked ? 0 : -1}
              onClick={() => {
                if (!inert) onChange(r);
              }}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                'min-h-11 rounded-md px-2 text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.98] aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:active:scale-100 md:min-h-8',
                checked
                  ? 'bg-background text-foreground shadow-card'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {LABELS[r]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
