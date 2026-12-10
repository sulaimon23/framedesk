import { Link, Outlet, useParams } from 'react-router';
import { FolderX } from 'lucide-react';
import { EmptyState } from '@/components';
import { Button } from '@/components/ui/button';
import { WorkspaceContext } from './WorkspaceContext';
import { useWorkspaces } from './WorkspacesContext';

/** Resolves `:workspaceId` against the loaded workspaces; unknown ids get a clear empty state. */
export function WorkspaceRoute() {
  const { workspaceId } = useParams();
  const workspaces = useWorkspaces();
  const workspace = workspaces.find((w) => w.id === workspaceId);

  if (!workspace) {
    const first = workspaces[0];
    return (
      <EmptyState
        icon={<FolderX />}
        title="Workspace not found"
        description="It may have been removed, or you may not have access to it."
        action={
          first && (
            <Button asChild variant="outline" size="sm">
              <Link to={`/w/${first.id}`}>Go to {first.name}</Link>
            </Button>
          )
        }
      />
    );
  }

  return (
    <WorkspaceContext.Provider value={{ workspace, workspaces }}>
      <Outlet />
    </WorkspaceContext.Provider>
  );
}
