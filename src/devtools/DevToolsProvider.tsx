import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import type { WorkspaceSummary } from '@/features/workspaces/WorkspaceContext';
import { DevToolsContext } from './context';

// Lazy so the panel ships as its own chunk and never delays first paint.
const DevTools = lazy(() => import('./DevTools'));

const isToggleShortcut = (e: KeyboardEvent) =>
  (e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.code === 'KeyD';

interface DevToolsProviderProps {
  workspaces: WorkspaceSummary[];
  children: ReactNode;
}

/**
 * Shares the panel's open state (account menu item, Ctrl/Cmd+Shift+D, `?devtools=1`)
 * and mounts the lazily loaded panel. The app runs against an in-browser mock backend,
 * so the failure-scenario tools are available in every build; they stay out of the
 * product chrome and are reached only through the account menu or the shortcut.
 */
export function DevToolsProvider({ workspaces, children }: DevToolsProviderProps) {
  const enabled = true;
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
      {enabled && (
        <Suspense fallback={null}>
          <DevTools workspaces={workspaces} open={open} onOpenChange={setOpen} />
        </Suspense>
      )}
    </DevToolsContext.Provider>
  );
}
