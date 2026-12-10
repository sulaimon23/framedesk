/**
 * Developer tools are on in the dev server, or in a build made with
 * `VITE_ENABLE_DEVTOOLS=true` (a deployed demo). Read at call time so tests can stub it.
 */
export function devToolsEnabled(): boolean {
  return import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEVTOOLS === 'true';
}
