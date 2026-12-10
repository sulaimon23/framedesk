import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { describe, expect, it } from 'vitest';
import { errorMessage, getErrorCode, isDefinitiveRejection } from '@/lib/errors';
import { MockNetworkTimeoutError } from '../mockLink';
import { GET, LIST, PUBLISH, UPDATE, codeOf, linkRun, makeCtx, run } from './helpers';

const W = 'ws-northwind';

describe('authorization', () => {
  it('VIEWER and EDITOR cannot publish; EDITOR can update; VIEWER cannot update', async () => {
    const ctx = makeCtx();
    const item = ctx.store.content.get('nw-6')!;
    ctx.store.roles.set(W, 'VIEWER');
    expect(codeOf(await run(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'a' }))).toBe('FORBIDDEN');
    expect(codeOf(await run(ctx, UPDATE, { w: W, id: 'nw-6', e: item.updatedAt }))).toBe(
      'FORBIDDEN',
    );
    ctx.store.roles.set(W, 'EDITOR');
    expect(codeOf(await run(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'b' }))).toBe('FORBIDDEN');
    const ok = await run(ctx, UPDATE, { w: W, id: 'nw-6', e: item.updatedAt });
    expect(ok.errors).toBeUndefined();
    expect(ok.data?.updateContentMetadata.title).toBe('New');
    expect(item.publicationStatus).toBe('DRAFT');
  });
});

describe('state rules', () => {
  it('publishing a PROCESSING item is INVALID_STATE', async () => {
    const ctx = makeCtx();
    const r = await run(ctx, PUBLISH, { w: W, id: 'nw-3', k: 'k' });
    expect(codeOf(r)).toBe('INVALID_STATE');
    expect(ctx.store.content.get('nw-3')!.publicationStatus).toBe('DRAFT');
  });

  it('stale expectedUpdatedAt is CONFLICT and applies nothing', async () => {
    const ctx = makeCtx();
    const before = { ...ctx.store.content.get('nw-6')! };
    const r = await run(ctx, UPDATE, { w: W, id: 'nw-6', e: '2020-01-01T00:00:00.000Z' });
    expect(codeOf(r)).toBe('CONFLICT');
    expect(ctx.store.content.get('nw-6')).toEqual(before);
  });

  it('unknown id is NOT_FOUND for mutations', async () => {
    const ctx = makeCtx();
    expect(codeOf(await run(ctx, PUBLISH, { w: W, id: 'nope', k: 'k' }))).toBe('NOT_FOUND');
    expect(codeOf(await run(ctx, PUBLISH, { w: 'ws-studio', id: 'nw-6', k: 'k2' }))).toBe(
      'NOT_FOUND',
    );
  });
});

describe('idempotency', () => {
  it('replays without a second write and without consuming rejectNextPublish', async () => {
    const ctx = makeCtx();
    const first = await run(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'K' });
    expect(first.data?.publishContent.publicationStatus).toBe('PUBLISHED');
    const writes = ctx.store.writeCount;
    ctx.scenarios.set({ rejectNextPublish: true });
    const second = await run(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'K' });
    expect(second.errors).toBeUndefined();
    expect(second.data?.publishContent).toEqual(first.data?.publishContent);
    expect(ctx.store.writeCount).toBe(writes);
    expect(ctx.scenarios.get().rejectNextPublish).toBe(true);
    // a fresh key does hit the rejection, then the flag resets
    expect(codeOf(await run(ctx, PUBLISH, { w: W, id: 'nw-7', k: 'K2' }))).toBe('FORBIDDEN');
    expect(ctx.scenarios.get().rejectNextPublish).toBe(false);
  });
});

describe('idempotency records', () => {
  const UNPUBLISH = PUBLISH.replace(/publishContent/g, 'unpublishContent');

  it('replays the response recorded at commit time, not the live record', async () => {
    const ctx = makeCtx();
    const first = await run(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'K' });
    const item = ctx.store.content.get('nw-6')!;
    // The item moves on after the commit (someone else unpublishes it).
    item.publicationStatus = 'DRAFT';
    item.updatedAt = ctx.store.clock.next();

    const replay = await run(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'K' });
    expect(replay.errors).toBeUndefined();
    expect(replay.data?.publishContent).toEqual(first.data?.publishContent);
    expect(replay.data?.publishContent.publicationStatus).toBe('PUBLISHED');
    expect(item.publicationStatus).toBe('DRAFT');
  });

  it('refuses a key reused for a different operation or item, writing nothing', async () => {
    const ctx = makeCtx();
    await run(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'K' });
    const writes = ctx.store.writeCount;

    const otherOp = await run(ctx, UNPUBLISH, { w: W, id: 'nw-6', k: 'K' });
    expect(codeOf(otherOp)).toBe('CONFLICT');
    expect(otherOp.errors?.[0]?.message).toBe('Idempotency key reused with different arguments.');
    expect(codeOf(await run(ctx, PUBLISH, { w: W, id: 'nw-7', k: 'K' }))).toBe('CONFLICT');

    expect(ctx.store.writeCount).toBe(writes);
    expect(ctx.store.content.get('nw-6')!.publicationStatus).toBe('PUBLISHED');
    expect(ctx.store.content.get('nw-7')!.publicationStatus).toBe('DRAFT');
  });

  it('scopes keys per workspace', async () => {
    const ctx = makeCtx();
    await run(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'K' });
    const r = await run(ctx, PUBLISH, { w: 'ws-studio', id: 'sl-5', k: 'K' });
    expect(r.errors).toBeUndefined();
    expect(ctx.store.content.get('sl-5')!.publicationStatus).toBe('PUBLISHED');
  });
});

describe('isolation', () => {
  it('does not leak items across workspaces', async () => {
    const ctx = makeCtx();
    const r = await run(ctx, GET, { w: 'ws-studio', id: 'nw-1' });
    expect(r.errors).toBeUndefined();
    expect(r.data?.content).toBeNull();
    const list = await run(ctx, LIST, { w: 'ws-studio', s: 50 });
    const ids = list.data?.workspaceContent.items.map((i: { id: string }) => i.id) as string[];
    expect(ids).toHaveLength(8);
    expect(ids.every((id) => id.startsWith('sl-'))).toBe(true);
  });
});

describe('filtering and pagination', () => {
  it('searches case-insensitively, paginates, counts', async () => {
    const ctx = makeCtx();
    const s = await run(ctx, LIST, { w: W, f: { search: 'KEYNOTE' } });
    expect(s.data?.workspaceContent.items.map((i: { id: string }) => i.id)).toEqual(['nw-3']);
    const p1 = await run(ctx, LIST, { w: W, p: 1, s: 3 });
    const p3 = await run(ctx, LIST, { w: W, p: 3, s: 3 });
    expect(p1.data?.workspaceContent.items).toHaveLength(3);
    expect(p3.data?.workspaceContent.items).toHaveLength(2);
    expect(p1.data?.workspaceContent.totalCount).toBe(8);
    const dates = p1.data?.workspaceContent.items.map(
      (i: { updatedAt: string }) => i.updatedAt,
    ) as string[];
    expect(dates).toEqual([...dates].sort().reverse());
    const pub = await run(ctx, LIST, { w: W, f: { status: 'PUBLISHED' }, s: 50 });
    expect(pub.data?.workspaceContent.totalCount).toBe(4);
  });

  it('INTERNAL when failWorkspaceContent', async () => {
    const ctx = makeCtx();
    ctx.scenarios.set({ failWorkspaceContent: true });
    expect(codeOf(await run(ctx, LIST, { w: W }))).toBe('INTERNAL');
  });
});

describe('mock link', () => {
  it('timeoutAfterCommit commits then errors, and the flag resets', async () => {
    const ctx = makeCtx();
    ctx.scenarios.set({ timeoutAfterCommit: true });
    const { error, result } = await linkRun(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'T' });
    expect(result).toBeUndefined();
    expect(error).toBeInstanceOf(MockNetworkTimeoutError);
    expect(ctx.store.content.get('nw-6')!.publicationStatus).toBe('PUBLISHED');
    expect(ctx.scenarios.get().timeoutAfterCommit).toBe(false);
    // safe retry with the same key
    const retry = await linkRun(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'T' });
    expect(retry.result.data.publishContent.publicationStatus).toBe('PUBLISHED');
  });

  it('timeoutAfterCommit does not fire on an errored mutation and stays armed', async () => {
    const ctx = makeCtx();
    ctx.store.roles.set(W, 'VIEWER');
    ctx.scenarios.set({ timeoutAfterCommit: true });
    const { error, result } = await linkRun(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'F' });
    expect(error).toBeUndefined();
    expect(result.errors?.[0]?.extensions?.code).toBe('FORBIDDEN');
    expect(ctx.scenarios.get().timeoutAfterCommit).toBe(true);

    // The next successful publish is the one that times out.
    ctx.store.roles.set(W, 'OWNER');
    const next = await linkRun(ctx, PUBLISH, { w: W, id: 'nw-6', k: 'G' });
    expect(next.error).toBeInstanceOf(MockNetworkTimeoutError);
    expect(ctx.scenarios.get().timeoutAfterCommit).toBe(false);
  });

  it('partialThumbnail yields null thumbnail and one error', async () => {
    const ctx = makeCtx();
    ctx.scenarios.set({ partialThumbnail: true });
    const { result } = await linkRun(ctx, GET, { w: W, id: 'nw-1' });
    expect(result.data.content.thumbnailUrl).toBeNull();
    expect(result.data.content.title).toBe('Spring Brand Film');
    expect(result.errors).toHaveLength(1);
  });
});

describe('isDefinitiveRejection', () => {
  it('only treats proven server refusals as rejections', () => {
    for (const c of ['FORBIDDEN', 'INVALID_STATE', 'NOT_FOUND', 'CONFLICT'] as const) {
      expect(isDefinitiveRejection(c)).toBe(true);
    }
    for (const c of ['NETWORK', 'INTERNAL', 'UNKNOWN'] as const) {
      expect(isDefinitiveRejection(c)).toBe(false);
    }
  });
});

describe('getErrorCode', () => {
  it('maps GraphQL and network errors', () => {
    const gql = new CombinedGraphQLErrors({
      errors: [{ message: 'x', extensions: { code: 'FORBIDDEN' } }],
    });
    expect(getErrorCode(gql)).toBe('FORBIDDEN');
    expect(getErrorCode(new MockNetworkTimeoutError())).toBe('NETWORK');
    expect(getErrorCode(new Error('boom'))).toBe('UNKNOWN');
    expect(getErrorCode(new DOMException('aborted', 'AbortError'))).toBe('NETWORK');
    expect(getErrorCode(new DOMException('timed out', 'TimeoutError'))).toBe('NETWORK');
    expect(getErrorCode(new TypeError('Failed to fetch'))).toBe('NETWORK');
    expect(errorMessage('NETWORK')).toMatch(/couldn't confirm/);
  });
});
