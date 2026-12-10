import { useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { useMutation } from '@apollo/client/react';
import { toast } from 'sonner';
import {
  RoleSwitcher,
  SimulationPanel,
  WorkspaceSwitcher,
  type SimulationFlags,
} from '@/components';
import { SimulateSetRoleDocument } from '@/graphql/generated/graphql';
import { usePermissions } from '@/features/permissions';
import type { WorkspaceSummary } from '@/features/workspaces/WorkspaceContext';
import { errorMessage, getErrorCode } from '@/lib/errors';
import { useScenarios } from './scenarios';

function RoleControl({ workspaceId }: { workspaceId: string }) {
  const { role } = usePermissions(workspaceId);
  // `_simulateSetRole` returns `WorkspacePermissions`, which is normalized by
  // `workspaceId` (see apollo.ts typePolicies). Apollo merges the returned entity into
  // the cache, and every `GetWorkspacePermissions` watcher for this workspace points at
  // that same entity, so all permission-gated UI re-renders with no refetch or manual
  // `update`. (The detail page's Publish button re-gates in place: Scenario B.)
  const [setRole, { loading }] = useMutation(SimulateSetRoleDocument);

  if (!role) {
    return (
      <div className="space-y-1.5 px-3" aria-busy="true" aria-label="Loading role">
        <div className="h-3 w-20 shimmer rounded" />
        <div className="h-11 shimmer rounded-lg md:h-9" />
      </div>
    );
  }

  return (
    <RoleSwitcher
      role={role}
      pending={loading}
      onChange={(next) => {
        if (next === role) return;
        setRole({ variables: { workspaceId, role: next } }).catch((err: unknown) => {
          toast.error(errorMessage(getErrorCode(err)));
        });
      }}
    />
  );
}

function SimulationControl({ workspaces }: { workspaces: WorkspaceSummary[] }) {
  const scenarios = useScenarios();
  const flags = useSyncExternalStore(scenarios.subscribe, scenarios.get);
  const { latencyMs, ...rest } = flags;

  function onChange({ workspaceLatency, ...patch }: Partial<SimulationFlags>) {
    // The panel calls per-workspace latency `workspaceLatency`; the mock flag is `latencyMs`.
    scenarios.set(workspaceLatency ? { ...patch, latencyMs: workspaceLatency } : patch);
  }

  return (
    <SimulationPanel
      {...rest}
      workspaceLatency={latencyMs}
      workspaces={workspaces}
      onChange={onChange}
      onReset={() => scenarios.reset()}
    />
  );
}

interface SidebarProps {
  workspaces: WorkspaceSummary[];
  activeId: string | undefined;
  loading: boolean;
  /** Called after the user picks a workspace (closes the mobile navigation sheet). */
  onNavigate?: () => void;
}

export function Sidebar({ workspaces, activeId, loading, onNavigate }: SidebarProps) {
  const navigate = useNavigate();
  const active = workspaces.find((w) => w.id === activeId);

  return (
    <div className="flex h-full flex-col gap-4 py-4">
      <div className="px-4 text-sm font-semibold tracking-tight">FrameDesk</div>
      <WorkspaceSwitcher
        workspaces={workspaces}
        activeId={active?.id ?? ''}
        loading={loading}
        // A new workspace starts from a clean URL: filters/pages belong to the old one.
        onChange={(id) => {
          navigate(`/w/${id}`);
          onNavigate?.();
        }}
      />
      <div className="mt-auto space-y-4">
        {active && <RoleControl key={active.id} workspaceId={active.id} />}
        <div className="px-3">
          <SimulationControl workspaces={workspaces} />
        </div>
      </div>
    </div>
  );
}
