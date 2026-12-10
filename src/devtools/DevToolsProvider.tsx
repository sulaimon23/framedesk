import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import type { WorkspaceSummary } from '@/features/workspaces/WorkspaceContext';
import { DevToolsContext } from './context';
import { devToolsEnabled } from './env';

// The condition is written out (not `devToolsEnabled()`) so Vite replaces it with a
// constant at build time: in a production build without `VITE_ENABLE_DEVTOOLS=true` it is
// `false`, the dynamic import is dead code, and `./DevTools` (with the scenario panel)
// is not emitted at all.
const DevTools =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEVTOOLS === 'true'
    ? lazy(() => import('./DevTools'))
    : null;

const isToggleShortcut = (e: KeyboardEvent) =>
  (e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.code === 'KeyD';

interface DevToolsProviderProps {
  workspaces: WorkspaceSummary[];
  children: ReactNode;
}

/**
 * Shares the panel's open state (account menu item, Ctrl/Cmd+Shift+D, `?devtools=1`)
 * and mounts the lazily loaded panel when enabled. When disabled it only renders its
 * children: no listener, no panel code.
 */
export function DevToolsProvider({ workspaces, children }: DevToolsProviderProps) {
  const enabled = DevTools !== null && devToolsEnabled();
  const [searchParams] = useSearchParams();
  const [open, setOpen] = useState(() => enabled && searchParams.get('devtools') === '1');

  useEffect(() => {
    if (!enabled) return;
    function onKeyDown(e: KeyboardEvent) {
      if (!isToggleShortcut(e) || e.repeat) return;
      e.preventDefault();
      setOpen((o) => !o);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);

  const value = useMemo(() => ({ enabled, open, setOpen }), [enabled, open]);

  return (
    <DevToolsContext.Provider value={value}>
      {children}
      {DevTools && enabled && (
        <Suspense fallback={null}>
          <DevTools workspaces={workspaces} open={open} onOpenChange={setOpen} />
        </Suspense>
      )}
    </DevToolsContext.Provider>
  );
}
