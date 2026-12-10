import { useSyncExternalStore } from 'react';
import { useScenarios } from '@/app/scenarios';
import type { WorkspaceSummary } from '@/features/workspaces/WorkspaceContext';
import { SimulationPanel, type SimulationFlags } from './SimulationPanel';

export interface DevToolsProps {
  workspaces: WorkspaceSummary[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Failure-scenario controls for the technical review. Loaded lazily by
 * `DevToolsProvider` only when enabled; open state is owned by the provider.
 */
export default function DevTools({ workspaces, open, onOpenChange }: DevToolsProps) {
  const scenarios = useScenarios();
  const flags = useSyncExternalStore(scenarios.subscribe, scenarios.get);
  const { latencyMs, ...rest } = flags;

  function onChange({ workspaceLatency, ...patch }: Partial<SimulationFlags>) {
    // The panel calls per-workspace latency `workspaceLatency`; the mock flag is `latencyMs`.
    scenarios.set(workspaceLatency ? { ...patch, latencyMs: workspaceLatency } : patch);
  }

  return (
    <>
      <SimulationPanel
        {...rest}
        open={open}
        onOpenChange={onOpenChange}
        workspaceLatency={latencyMs}
        workspaces={workspaces}
        onChange={onChange}
        onReset={() => scenarios.reset()}
      />
    </>
  );
}
