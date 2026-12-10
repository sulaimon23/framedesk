import type { ContentFilter, Role, UpdateContentMetadataInput } from '@/graphql/generated/graphql';
import { conflict, forbidden, internal, invalidState, notFound } from './errors';
import type { Scenarios } from './scenarios';
import type { ContentRecord, Store } from './store';

export interface MockContext {
  store: Store;
  scenarios: Scenarios;
}

interface Permissions {
  workspaceId: string;
  role: Role;
  canView: boolean;
  canEdit: boolean;
  canPublish: boolean;
  canUnpublish: boolean;
}

function permissionsFor(store: Store, workspaceId: string): Permissions {
  const role = store.roles.get(workspaceId) ?? 'VIEWER';
  return {
    workspaceId,
    role,
    canView: true,
    canEdit: role === 'OWNER' || role === 'EDITOR',
    canPublish: role === 'OWNER',
    canUnpublish: role === 'OWNER',
  };
}

function findItem(store: Store, workspaceId: string, id: string): ContentRecord | null {
  const item = store.content.get(id);
  return item && item.workspaceId === workspaceId ? item : null;
}

function requireItem(store: Store, workspaceId: string, id: string): ContentRecord {
  const item = findItem(store, workspaceId, id);
  if (!item) throw notFound();
  return item;
}

function changePublication(
  ctx: MockContext,
  args: { workspaceId: string; id: string; idempotencyKey: string },
  target: 'PUBLISHED' | 'DRAFT',
): ContentRecord {
  const { store, scenarios } = ctx;
  const { workspaceId, id, idempotencyKey } = args;
  const cacheKey = `${workspaceId}:${idempotencyKey}`;
  const op = target === 'PUBLISHED' ? 'publish' : 'unpublish';

  // Idempotent replay: return the response recorded at commit time without re-checking
  // anything. A key is bound to the request it was first used with; reusing it for a
  // different operation or item is a client bug, refused rather than silently replayed.
  const seen = store.idempotency.get(cacheKey);
  if (seen) {
    if (seen.op !== op || seen.id !== id) {
      throw conflict('Idempotency key reused with different arguments.');
    }
    return seen.result;
  }

  const item = requireItem(store, workspaceId, id);

  if (scenarios.get().rejectNextPublish) {
    scenarios.set({ rejectNextPublish: false });
    throw forbidden();
  }
  const perms = permissionsFor(store, workspaceId);
  if (target === 'PUBLISHED' ? !perms.canPublish : !perms.canUnpublish) throw forbidden();
  if (target === 'PUBLISHED' && item.processingStatus !== 'READY') throw invalidState();

  if (item.publicationStatus !== target) {
    item.publicationStatus = target;
    item.updatedAt = store.clock.next();
    store.writeCount += 1;
  }
  store.idempotency.set(cacheKey, { op, id, result: { ...item } });
  return item;
}

export const resolvers = {
  Query: {
    workspaces: (_: unknown, __: unknown, { store }: MockContext) => store.workspaces,

    workspacePermissions: (_: unknown, args: { workspaceId: string }, { store }: MockContext) =>
      permissionsFor(store, args.workspaceId),

    workspaceContent: (
      _: unknown,
      args: {
        workspaceId: string;
        filter?: ContentFilter | null;
        page?: number | null;
        pageSize?: number | null;
      },
      { store, scenarios }: MockContext,
    ) => {
      if (scenarios.get().failWorkspaceContent) throw internal('Failed to load content.');
      const page = Math.max(1, Math.floor(args.page ?? 1));
      const pageSize = Math.min(50, Math.max(1, Math.floor(args.pageSize ?? 10)));
      const f = args.filter ?? {};
      const search = f.search?.trim().toLowerCase();
      const all = [...store.content.values()]
        .filter((c) => c.workspaceId === args.workspaceId)
        .filter((c) => !search || c.title.toLowerCase().includes(search))
        .filter((c) => !f.type || c.type === f.type)
        .filter((c) => !f.status || c.publicationStatus === f.status)
        .filter((c) => !f.visibility || c.visibility === f.visibility)
        .sort((a, b) =>
          a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : a.id.localeCompare(b.id),
        );
      const start = (page - 1) * pageSize;
      return { items: all.slice(start, start + pageSize), totalCount: all.length, page, pageSize };
    },

    content: (_: unknown, args: { workspaceId: string; id: string }, { store }: MockContext) =>
      findItem(store, args.workspaceId, args.id),
  },

  Content: {
    thumbnailUrl: (parent: ContentRecord, _: unknown, { scenarios }: MockContext) => {
      if (scenarios.get().partialThumbnail) throw internal('Thumbnail service unavailable');
      return parent.thumbnailUrl;
    },
  },

  Mutation: {
    updateContentMetadata: (
      _: unknown,
      args: {
        workspaceId: string;
        id: string;
        input: UpdateContentMetadataInput;
        expectedUpdatedAt: string;
      },
      { store }: MockContext,
    ) => {
      const item = requireItem(store, args.workspaceId, args.id);
      if (!permissionsFor(store, args.workspaceId).canEdit) throw forbidden();
      if (args.expectedUpdatedAt !== item.updatedAt) throw conflict();
      const { title, description, visibility } = args.input;
      if (title != null) item.title = title;
      if (description !== undefined) item.description = description;
      if (visibility != null) item.visibility = visibility;
      item.updatedAt = store.clock.next();
      store.writeCount += 1;
      return item;
    },

    publishContent: (
      _: unknown,
      args: { workspaceId: string; id: string; idempotencyKey: string },
      ctx: MockContext,
    ) => changePublication(ctx, args, 'PUBLISHED'),

    unpublishContent: (
      _: unknown,
      args: { workspaceId: string; id: string; idempotencyKey: string },
      ctx: MockContext,
    ) => changePublication(ctx, args, 'DRAFT'),

    _simulateSetRole: (
      _: unknown,
      args: { workspaceId: string; role: Role },
      { store }: MockContext,
    ) => {
      store.roles.set(args.workspaceId, args.role);
      return permissionsFor(store, args.workspaceId);
    },
  },
};
