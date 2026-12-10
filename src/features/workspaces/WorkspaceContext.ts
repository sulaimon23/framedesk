import { createContext, useContext } from 'react';
import type { GetWorkspacesQuery } from '@/graphql/generated/graphql';

export type WorkspaceSummary = GetWorkspacesQuery['workspaces'][number];

export interface WorkspaceContextValue {
  workspace: WorkspaceSummary;
  workspaces: WorkspaceSummary[];
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

/** The workspace selected in the URL. Only valid below `WorkspaceRoute`. */
export function useCurrentWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error('useCurrentWorkspace must be used inside WorkspaceRoute');
  return value;
}
