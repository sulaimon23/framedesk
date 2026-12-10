import { useRef, type KeyboardEvent } from 'react';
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

export function RoleSwitcher({ role, onChange, disabled, pending }: RoleSwitcherProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const inert = disabled || pending;

  function onKeyDown(e: KeyboardEvent, index: number) {
    const n = ROLES.length;
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % n;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (index - 1 + n) % n;
    if (next >= 0) {
      e.preventDefault();
      refs.current[next]?.focus();
      onChange(ROLES[next] as Role);
    }
  }

  return (
    <div className="space-y-1.5 px-3">
      <div className="flex items-center justify-between">
        <span id="role-switcher-label" className="text-xs font-medium text-muted-foreground">
          Simulated role
        </span>
        {pending && <Loader2 aria-label="Switching role" className="size-3 animate-spin" />}
      </div>
      <div
        role="radiogroup"
        aria-labelledby="role-switcher-label"
        aria-busy={pending || undefined}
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
              tabIndex={checked ? 0 : -1}
              disabled={inert}
              onClick={() => onChange(r)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                'min-h-11 rounded-md px-2 text-xs font-medium transition-colors duration-150 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 md:min-h-8',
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
