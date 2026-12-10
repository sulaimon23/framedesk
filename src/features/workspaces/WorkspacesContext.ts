import { createContext, useContext } from 'react';
import type { WorkspaceSummary } from './WorkspaceContext';

/** All workspaces, loaded once by the root layout. */
export const WorkspacesContext = createContext<WorkspaceSummary[] | null>(null);

export function useWorkspaces(): WorkspaceSummary[] {
  const value = useContext(WorkspacesContext);
  if (!value) throw new Error('useWorkspaces must be used inside RootLayout');
  return value;
}
