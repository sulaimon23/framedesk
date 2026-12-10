import { act, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { IDLE, publishReducer, type PublishState } from '@/features/content/publishMachine';
import { ROLE_CAPABILITIES, can } from '@/features/permissions';
import { createApolloClient } from '@/app/apollo';
import { GetWorkspacePermissionsDocument } from '@/graphql/generated/graphql';
import { createMockLink } from '@/mocks/mockLink';
import { createScenarios } from '@/mocks/scenarios';
import { createStore } from '@/mocks/store';
import type { Role } from '@/graphql/generated/graphql';

function metadata() {
  return screen.getByText('Publication').closest('dl')!;
}

describe('publishReducer', () => {
  const pending: PublishState = { status: 'pending', action: 'publish', idempotencyKey: 'k1' };
  const unknown: PublishState = { status: 'unknown', action: 'publish', idempotencyKey: 'k1' };

  it('walks the happy path', () => {
    const s1 = publishReducer(IDLE, { type: 'SUBMIT', action: 'publish', idempotencyKey: 'k1' });
    expect(s1).toEqual(pending);
    const s2 = publishReducer(s1, { type: 'CONFIRMED' });
    expect(s2).toEqual({ status: 'success', action: 'publish' });
    expect(publishReducer(s2, { type: 'RESOLVED' })).toEqual(IDLE);
  });

  it('keeps the key when the outcome is unknown and only allows replaying it', () => {
    expect(publishReducer(pending, { type: 'NO_CONFIRMATION' })).toEqual(unknown);
    // A fresh key (new attempt) is refused while the outcome is unknown.
    expect(
      publishReducer(unknown, { type: 'SUBMIT', action: 'publish', idempotencyKey: 'k2' }),
    ).toBe(unknown);
    expect(
      publishReducer(unknown, { type: 'SUBMIT', action: 'publish', idempotencyKey: 'k1' }),
    ).toEqual(pending);
  });

  it('ignores double submits and stray events', () => {
    expect(
      publishReducer(pending, { type: 'SUBMIT', action: 'publish', idempotencyKey: 'k2' }),
    ).toBe(pending);
    expect(publishReducer(pending, { type: 'RESOLVED' })).toBe(pending);
    expect(publishReducer(IDLE, { type: 'CONFIRMED' })).toBe(IDLE);
    expect(publishReducer(IDLE, { type: 'REJECTED', code: 'FORBIDDEN' })).toBe(IDLE);
    expect(publishReducer(pending, { type: 'REJECTED', code: 'FORBIDDEN' })).toEqual({
      status: 'rejected',
      action: 'publish',
      code: 'FORBIDDEN',
    });
  });
});

describe('ROLE_CAPABILITIES', () => {
  it('matches what the server returns for each role', async () => {
    const store = createStore();
    const client = createApolloClient({
      link: createMockLink({ store, scenarios: createScenarios({ defaultLatencyMs: 0 }) }),
    });
    for (const role of Object.keys(ROLE_CAPABILITIES) as Role[]) {
      store.roles.set('ws-studio', role);
      const { data } = await client.query({
        query: GetWorkspacePermissionsDocument,
        variables: { workspaceId: 'ws-studio' },
        fetchPolicy: 'network-only',
      });
      const perms = data!.workspacePermissions as Parameters<typeof can>[0];
      for (const cap of ['view', 'edit', 'publish', 'unpublish'] as const) {
        expect(can(perms, cap)).toBe(ROLE_CAPABILITIES[role].includes(cap));
      }
    }
  });
});

describe('Publish / unpublish', () => {
  it('publishes only after confirmation, shows the success tick, then offers Unpublish', async () => {
    const { user, scenarios } = renderWithProviders({ route: '/w/ws-northwind/content/nw-6' });
    scenarios.set({ defaultLatencyMs: 50 });
    const publish = await screen.findByRole('button', { name: 'Publish' });
    await waitFor(() => expect(publish).not.toHaveAttribute('aria-disabled'));
    await user.click(publish);

    // Pending: spinner label, badge unchanged (no optimistic flip).
    expect(screen.getByRole('button', { name: 'Publishing…' })).toHaveAttribute('aria-disabled');
    expect(within(metadata()).getByText('Draft')).toBeInTheDocument();

    expect(await screen.findByRole('button', { name: 'Published' })).toBeInTheDocument();
    expect(within(metadata()).getByText('Published')).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Unpublish' }, { timeout: 2500 }),
    ).not.toHaveAttribute('aria-disabled');
  });

  it('unpublish toast offers Undo, which publishes again with a new key', async () => {
    const { user, store } = renderWithProviders({ route: '/w/ws-northwind/content/nw-1' });
    const unpublish = await screen.findByRole('button', { name: 'Unpublish' });
    await waitFor(() => expect(unpublish).not.toHaveAttribute('aria-disabled'));
    await user.click(unpublish);

    await waitFor(() => expect(store.content.get('nw-1')!.publicationStatus).toBe('DRAFT'));
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(store.content.get('nw-1')!.publicationStatus).toBe('PUBLISHED'));
    expect(store.idempotency.size).toBe(2);
    await waitFor(() => expect(within(metadata()).getByText('Published')).toBeInTheDocument());
  });

  it('drops cached lists after a publish, so a filtered list never shows the item stale', async () => {
    const { user, router } = renderWithProviders({ route: '/w/ws-northwind?status=DRAFT' });
    expect((await screen.findAllByText('Team Offsite Photos')).length).toBeGreaterThan(0);

    await act(() => router.navigate('/w/ws-northwind/content/nw-6'));
    const publish = await screen.findByRole('button', { name: 'Publish' });
    await waitFor(() => expect(publish).not.toHaveAttribute('aria-disabled'));
    await user.click(publish);
    await waitFor(() => expect(within(metadata()).getByText('Published')).toBeInTheDocument());

    await act(() => router.navigate('/w/ws-northwind?status=DRAFT'));
    // Not even for the first frame: the cached DRAFT page was evicted, so it reloads.
    expect(screen.queryByText('Team Offsite Photos')).not.toBeInTheDocument();
    expect((await screen.findAllByText('Customer Story: Acme')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Team Offsite Photos')).not.toBeInTheDocument();
  });
});
