import { useEffect, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router';
import { useScenarios } from '@/app/scenarios';
import type { WorkspaceSummary } from '@/features/workspaces/WorkspaceContext';
import { SimulationPanel, type SimulationFlags } from './SimulationPanel';

export interface DevToolsProps {
  workspaces: WorkspaceSummary[];
}

const isToggleShortcut = (e: KeyboardEvent) =>
  (e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.code === 'KeyD';

/**
 * Failure-scenario controls for the technical review. Loaded lazily by
 * `DevToolsProvider` only when enabled. Entry points: Ctrl/Cmd+Shift+D, the "Dev" pill
 * (bottom-left), or `?devtools=1` in the URL to open on load.
 */
export default function DevTools({ workspaces }: DevToolsProps) {
  const [searchParams] = useSearchParams();
  const [open, setOpen] = useState(() => searchParams.get('devtools') === '1');
  const scenarios = useScenarios();
  const flags = useSyncExternalStore(scenarios.subscribe, scenarios.get);
  const { latencyMs, ...rest } = flags;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!isToggleShortcut(e) || e.repeat) return;
      e.preventDefault();
      setOpen((o) => !o);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function onChange({ workspaceLatency, ...patch }: Partial<SimulationFlags>) {
    // The panel calls per-workspace latency `workspaceLatency`; the mock flag is `latencyMs`.
    scenarios.set(workspaceLatency ? { ...patch, latencyMs: workspaceLatency } : patch);
  }

  return (
    <>
      <button
        type="button"
        aria-label="Developer tools"
        title="Developer tools (Ctrl/Cmd+Shift+D)"
        onClick={() => setOpen(true)}
        className="fixed bottom-3 left-3 z-40 rounded-full border bg-background px-2 py-0.5 font-mono text-[11px] text-muted-foreground opacity-60 outline-none hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        Dev
      </button>
      <SimulationPanel
        {...rest}
        open={open}
        onOpenChange={setOpen}
        workspaceLatency={latencyMs}
        workspaces={workspaces}
        onChange={onChange}
        onReset={() => scenarios.reset()}
      />
    </>
  );
}
