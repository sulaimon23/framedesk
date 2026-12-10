import { Navigate, Outlet, useLocation, useMatch } from 'react-router';
import { useQuery } from '@apollo/client/react';
import { Inbox } from 'lucide-react';
import { AppShell, EmptyState, ErrorState, PageSkeleton } from '@/components';
import { GetWorkspacesDocument } from '@/graphql/generated/graphql';
import { WorkspacesContext, useWorkspaces } from '@/features/workspaces/WorkspacesContext';
import { errorMessage, getErrorCode } from '@/lib/errors';
import { DevToolsProvider } from '@/devtools/DevToolsProvider';
import { AccountMenuContainer } from './AccountMenuContainer';
import { Sidebar } from './Sidebar';

/** App frame: loads workspaces once, renders the shell, and gates every page on that load. */
export function RootLayout() {
  const { data, loading, error, refetch } = useQuery(GetWorkspacesDocument);
  const match = useMatch('/w/:workspaceId/*');
  const { pathname } = useLocation();
  const workspaces = data?.workspaces;
  const activeId = match?.params.workspaceId;
  // Only a workspace the user belongs to has a role to show or switch.
  const activeWorkspace = workspaces?.find((w) => w.id === activeId);

  let body;
  if (!workspaces && loading) {
    body = (
      <div className="-m-4 md:-m-6">
        <PageSkeleton />
      </div>
    );
  } else if (!workspaces) {
    body = (
      <ErrorState
        title="Couldn't load workspaces"
        description={errorMessage(getErrorCode(error))}
        onRetry={() => void refetch().catch(() => undefined)}
        retrying={loading}
      />
    );
  } else {
    body = (
      <WorkspacesContext.Provider value={workspaces}>
        <Outlet />
      </WorkspacesContext.Provider>
    );
  }

  return (
    <>
      <AppShell
        sidebar={
          <Sidebar
            workspaces={workspaces ?? []}
            activeId={activeId}
            loading={loading && !workspaces}
          />
        }
        navigationKey={pathname}
        account={<AccountMenuContainer workspaceId={activeWorkspace?.id} />}
      >
        {body}
      </AppShell>
      {/* Outside the product chrome and landmarks; renders nothing unless enabled. */}
      <DevToolsProvider workspaces={workspaces ?? []} />
    </>
  );
}

export function RedirectToFirstWorkspace() {
  const first = useWorkspaces()[0];
  if (!first) {
    return (
      <EmptyState
        icon={<Inbox />}
        title="No workspaces yet"
        description="You aren't a member of any workspace."
      />
    );
  }
  return <Navigate to={`/w/${first.id}`} replace />;
}
