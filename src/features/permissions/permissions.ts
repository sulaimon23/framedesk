import type { PermissionFieldsFragment, Role } from '@/graphql/generated/graphql';

export type Capability = 'view' | 'edit' | 'publish' | 'unpublish';

/**
 * Role -> capabilities, mirroring `permissionsFor` in the server resolvers.
 * Kept for documentation/tests; at runtime the UI reads the server's own booleans
 * (`canPublish`, ...) so a server-side policy change never needs a client release.
 */
export const ROLE_CAPABILITIES: Record<Role, readonly Capability[]> = {
  OWNER: ['view', 'edit', 'publish', 'unpublish'],
  EDITOR: ['view', 'edit'],
  VIEWER: ['view'],
};

type PermissionFlags = Pick<
  PermissionFieldsFragment,
  'canView' | 'canEdit' | 'canPublish' | 'canUnpublish'
>;

/**
 * Pure check. Unknown permissions (still loading, failed) deny by default.
 *
 * This only gates the UI. It is UX, not security: the server re-checks every
 * mutation, and every mutation handler treats FORBIDDEN as an expected outcome.
 */
export function can(perms: PermissionFlags | null | undefined, capability: Capability): boolean {
  if (!perms) return false;
  switch (capability) {
    case 'view':
      return perms.canView;
    case 'edit':
      return perms.canEdit;
    case 'publish':
      return perms.canPublish;
    case 'unpublish':
      return perms.canUnpublish;
  }
}
