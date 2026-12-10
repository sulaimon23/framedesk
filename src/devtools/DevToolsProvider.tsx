import { lazy, Suspense } from 'react';
import type { DevToolsProps } from './DevTools';
import { devToolsEnabled } from './env';

// The condition is written out (not `devToolsEnabled()`) so Vite replaces it with a
// constant at build time: in a production build without `VITE_ENABLE_DEVTOOLS=true` it is
// `false`, the dynamic import is dead code, and `./DevTools` (with the scenario panel)
// is not emitted at all.
const DevTools =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEVTOOLS === 'true'
    ? lazy(() => import('./DevTools'))
    : null;

/** Mounts the developer tools when enabled; renders nothing (and loads nothing) otherwise. */
export function DevToolsProvider(props: DevToolsProps) {
  if (!DevTools || !devToolsEnabled()) return null;
  return (
    <Suspense fallback={null}>
      <DevTools {...props} />
    </Suspense>
  );
}
