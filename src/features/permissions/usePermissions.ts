import { useCallback } from 'react';
import { useQuery } from '@apollo/client/react';
import { GetWorkspacePermissionsDocument } from '@/graphql/generated/graphql';
import { useFragment as unmask } from '@/graphql/generated';
import { PermissionFieldsFragmentDoc } from '@/graphql/generated/graphql';
import { can as canPure, type Capability } from './permissions';

/**
 * Permissions for one workspace, straight from the server.
 *
 * `cache-and-network`: render instantly from cache, then confirm with the server.
 * The account menu's role switch (a mutation) writes the new `WorkspacePermissions` entity into the
 * normalized cache, so every consumer of this hook re-renders (and re-gates) without
 * a reload. Mutation handlers call `refetch()` after a FORBIDDEN so the UI catches up
 * with a server-side change it did not know about.
 */
export function usePermissions(workspaceId: string) {
  const { data, loading, refetch } = useQuery(GetWorkspacePermissionsDocument, {
    variables: { workspaceId },
    fetchPolicy: 'cache-and-network',
  });
  const permissions = unmask(PermissionFieldsFragmentDoc, data?.workspacePermissions) ?? null;

  const can = useCallback(
    (capability: Capability) => canPure(permissions, capability),
    [permissions],
  );

  const refetchPermissions = useCallback(() => {
    // Fire and forget: callers only need the cache to update; errors surface on the next read.
    void refetch().catch(() => undefined);
  }, [refetch]);

  return {
    permissions,
    role: permissions?.role ?? null,
    can,
    loading: loading && !permissions,
    refetch: refetchPermissions,
  };
}
