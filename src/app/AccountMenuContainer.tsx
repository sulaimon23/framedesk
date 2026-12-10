import { useMutation } from '@apollo/client/react';
import { toast } from 'sonner';
import { AccountMenu, type AccountUser } from '@/components';
import { SimulateSetRoleDocument } from '@/graphql/generated/graphql';
import { usePermissions } from '@/features/permissions';
import { useDevTools } from '@/devtools/context';
import { errorMessage, getErrorCode } from '@/lib/errors';

/** There is no auth in this demo: one fixed user. */
const DEMO_USER: AccountUser = {
  name: 'Sulaimon Taiwo',
  email: 'taiwo@framedesk.app',
  initials: 'ST',
};

/** The menu item only exists when developer tools are enabled in this build. */
function useDevToolsItem() {
  const { enabled, setOpen } = useDevTools();
  return enabled ? { onOpen: () => setOpen(true) } : undefined;
}

const signOut = () => toast('Signed out (demo)');

function WorkspaceAccountMenu({ workspaceId }: { workspaceId: string }) {
  const { role } = usePermissions(workspaceId);
  // `_simulateSetRole` returns `WorkspacePermissions`, which is normalized by
  // `workspaceId` (see apollo.ts typePolicies). Apollo merges the returned entity into
  // the cache, and every `GetWorkspacePermissions` watcher for this workspace points at
  // that same entity, so all permission-gated UI re-renders with no refetch or manual
  // `update`. (The detail page's Publish button re-gates in place: Scenario B.)
  const [setRole, { loading }] = useMutation(SimulateSetRoleDocument);
  const devTools = useDevToolsItem();

  return (
    <AccountMenu
      user={DEMO_USER}
      role={role}
      pending={loading}
      devTools={devTools}
      onSignOut={signOut}
      onRoleChange={(next) => {
        if (next === role) return;
        setRole({ variables: { workspaceId, role: next } }).catch((err: unknown) => {
          toast.error(errorMessage(getErrorCode(err)));
        });
      }}
    />
  );
}

/** Account menu for the sidebar footer. Roles are per workspace; outside one, role switching is off. */
export function AccountMenuContainer({ workspaceId }: { workspaceId: string | undefined }) {
  const devTools = useDevToolsItem();
  if (!workspaceId) {
    return (
      <AccountMenu
        user={DEMO_USER}
        role={null}
        devTools={devTools}
        onRoleChange={() => undefined}
        onSignOut={signOut}
      />
    );
  }
  // Keyed so a pending mutation's state does not carry over to another workspace.
  return <WorkspaceAccountMenu key={workspaceId} workspaceId={workspaceId} />;
}
