import type { ReactNode } from 'react';
import { useCurrentWorkspace } from '@/features/workspaces/WorkspaceContext';
import type { Capability } from './permissions';
import { usePermissions } from './usePermissions';

interface CanProps {
  capability: Capability;
  children: ReactNode;
  fallback?: ReactNode;
}

/** UI gating only. The server is the authority; see `permissions.ts`. */
export function Can({ capability, children, fallback = null }: CanProps) {
  const { workspace } = useCurrentWorkspace();
  const { can } = usePermissions(workspace.id);
  return <>{can(capability) ? children : fallback}</>;
}
