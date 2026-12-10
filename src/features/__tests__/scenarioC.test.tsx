import type { ApolloLink } from '@apollo/client';
import { act, screen, waitFor, within } from '@testing-library/react';
import { createFaultLink } from '@/test/faultLink';
import { renderWithProviders } from '@/test/renderWithProviders';

function metadata() {
  return screen.getByText('Publication').closest('dl')!;
}

async function publishIntoUnknown({ link }: { link?: ApolloLink } = {}) {
  const ctx = renderWithProviders({
    route: '/w/ws-northwind/content/nw-6',
    scenarios: { timeoutAfterCommit: true },
    link,
  });
  const publish = await screen.findByRole('button', { name: 'Publish' });
  await waitFor(() => expect(publish).not.toHaveAttribute('aria-disabled'));
  await ctx.user.click(publish);

  const panel = await screen.findByRole('region', { name: 'Outcome unknown' });
  return { ...ctx, panel };
}

describe('Scenario C: timeout after the server committed', () => {
  it('shows "Outcome unknown", never PUBLISHED, and blocks fresh attempts', async () => {
    const { panel, store } = await publishIntoUnknown();

    // The server did commit...
    expect(store.content.get('nw-6')!.publicationStatus).toBe('PUBLISHED');
    // ...but the UI only says what it knows.
    expect(within(metadata()).getByText('Outcome unknown')).toBeInTheDocument();
    expect(within(metadata()).queryByText('Published')).not.toBeInTheDocument();
    expect(within(metadata()).queryByText('Draft')).not.toBeInTheDocument();
    expect(panel).toHaveTextContent(
      "We didn't get a confirmation. The change may or may not have been applied.",
    );
    expect(panel.parentElement).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('button', { name: 'Publish' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('"Check status" re-reads the item and shows the real status', async () => {
    const { user, panel, operations } = await publishIntoUnknown();
    const before = operations.length;

    await user.click(within(panel).getByRole('button', { name: 'Check status' }));

    await waitFor(() => expect(within(metadata()).getByText('Published')).toBeInTheDocument());
    expect(screen.queryByRole('region', { name: 'Outcome unknown' })).not.toBeInTheDocument();
    expect(operations.slice(before)).toEqual(['GetContent']);
    expect(screen.getByRole('button', { name: 'Unpublish' })).not.toHaveAttribute('aria-disabled');
  });

  it('"Retry safely" replays the same idempotency key: no second write', async () => {
    const { user, panel, store, operations } = await publishIntoUnknown();
    const writesAfterCommit = store.writeCount;
    expect(writesAfterCommit).toBe(1);
    const firstKey = [...store.idempotency.keys()];
    expect(firstKey).toHaveLength(1);

    await user.click(within(panel).getByRole('button', { name: 'Retry safely' }));

    await waitFor(() => expect(within(metadata()).getByText('Published')).toBeInTheDocument());
    expect(store.writeCount).toBe(writesAfterCommit);
    // Same key reused: the server's idempotency table did not grow.
    expect([...store.idempotency.keys()]).toEqual(firstKey);
    expect(operations.filter((o) => o === 'PublishContent')).toHaveLength(2);
    expect(await screen.findByText('Published', { selector: '[data-title]' })).toBeInTheDocument();
  });

  it('never retries on its own', async () => {
    const { operations } = await publishIntoUnknown();
    await new Promise((r) => setTimeout(r, 300));
    expect(operations.filter((o) => o === 'PublishContent')).toHaveLength(1);
    expect(screen.getByRole('region', { name: 'Outcome unknown' })).toBeInTheDocument();
  });
});

describe('Scenario C: robustness', () => {
  it('keeps the unknown outcome across navigation; "Retry safely" still reuses the key', async () => {
    const { user, router, store } = await publishIntoUnknown();
    expect(store.idempotency.size).toBe(1);

    await act(() => router.navigate('/w/ws-northwind'));
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('region', { name: 'Outcome unknown' })).not.toBeInTheDocument();

    await act(() => router.navigate('/w/ws-northwind/content/nw-6'));
    const panel = await screen.findByRole('region', { name: 'Outcome unknown' });
    // Whatever the revalidated item says, a fresh attempt stays gated until resolved.
    expect(screen.getByRole('button', { name: /^(Publish|Unpublish)$/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    await user.click(within(panel).getByRole('button', { name: 'Retry safely' }));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Outcome unknown' })).not.toBeInTheDocument(),
    );
    expect(store.idempotency.size).toBe(1);
    expect(store.writeCount).toBe(1);
  });

  it('a failed "Check status" keeps the page and the unknown state', async () => {
    const faults = createFaultLink();
    const { user, panel } = await publishIntoUnknown({ link: faults.link });
    const heading = screen.getByRole('heading', { level: 1, name: 'Team Offsite Photos' });

    faults.failNext('GetContent', () => new TypeError('Failed to fetch'));
    await user.click(within(panel).getByRole('button', { name: 'Check status' }));

    expect(
      await screen.findByText(
        "We couldn't confirm the result. Check the item's status before retrying.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Team Offsite Photos' })).toBe(heading);
    expect(screen.getByRole('region', { name: 'Outcome unknown' })).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load this item")).not.toBeInTheDocument();
    // The one-off read failed; the page's own query was not disturbed.
    expect(screen.queryByText(/Couldn't refresh this item/)).not.toBeInTheDocument();
    expect(within(metadata()).getByText('Outcome unknown')).toBeInTheDocument();
  });

  it('revalidates a cached item on revisit; a failed revalidation keeps it with a dismissible banner', async () => {
    const faults = createFaultLink();
    const { user, router, store, operations } = renderWithProviders({
      route: '/w/ws-northwind/content/nw-6',
      link: faults.link,
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Team Offsite Photos' }),
    ).toBeInTheDocument();
    await act(() => router.navigate('/w/ws-northwind'));
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);

    // Changed elsewhere while we were away: revisiting shows the cached copy at once,
    // then the server's version.
    store.content.get('nw-6')!.publicationStatus = 'PUBLISHED';
    const before = operations.filter((o) => o === 'GetContent').length;
    await act(() => router.navigate('/w/ws-northwind/content/nw-6'));
    expect(screen.getByRole('heading', { level: 1, name: 'Team Offsite Photos' })).toBeVisible();
    await waitFor(() => expect(within(metadata()).getByText('Published')).toBeInTheDocument());
    expect(operations.filter((o) => o === 'GetContent').length).toBe(before + 1);

    // Away and back again, and this time the revalidation fails.
    await act(() => router.navigate('/w/ws-northwind'));
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);
    faults.failNext('GetContent', () => new TypeError('Failed to fetch'));
    await act(() => router.navigate('/w/ws-northwind/content/nw-6'));

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent("Couldn't refresh this item");
    expect(screen.getByRole('heading', { level: 1, name: 'Team Offsite Photos' })).toBeVisible();
    expect(within(metadata()).getByText('Published')).toBeInTheDocument();
    // A network failure is not a partial response.
    expect(screen.queryByText(/Some details couldn't be loaded/)).not.toBeInTheDocument();

    await user.click(within(banner).getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Team Offsite Photos' })).toBeVisible();
  });

  it.each([
    ['an AbortError', () => new DOMException('The operation was aborted.', 'AbortError')],
    ['a TimeoutError', () => new DOMException('Timed out.', 'TimeoutError')],
    ['an unrecognised error', () => new Error('socket hang up')],
  ])('treats %s during publish as "outcome unknown", not a rejection', async (_, makeError) => {
    const faults = createFaultLink();
    const { user } = renderWithProviders({
      route: '/w/ws-northwind/content/nw-6',
      link: faults.link,
    });
    const publish = await screen.findByRole('button', { name: 'Publish' });
    await waitFor(() => expect(publish).not.toHaveAttribute('aria-disabled'));

    faults.failNext('PublishContent', makeError);
    await user.click(publish);

    expect(await screen.findByRole('region', { name: 'Outcome unknown' })).toBeInTheDocument();
    expect(screen.queryByText('Something unexpected happened. Please try again.')).toBeNull();
    expect(publish).toHaveAttribute('aria-disabled', 'true');
  });

  it('a double click sends exactly one mutation', async () => {
    const { operations } = renderWithProviders({ route: '/w/ws-northwind/content/nw-6' });
    const publish = await screen.findByRole('button', { name: 'Publish' });
    await waitFor(() => expect(publish).not.toHaveAttribute('aria-disabled'));

    // Both clicks land before React re-renders the button as busy.
    act(() => {
      publish.click();
      publish.click();
    });

    await waitFor(() => expect(within(metadata()).getByText('Published')).toBeInTheDocument());
    expect(operations.filter((o) => o === 'PublishContent')).toHaveLength(1);
  });

  it('"Undo" while an outcome is unknown does not send a mutation', async () => {
    const { user, scenarios, operations } = renderWithProviders({
      route: '/w/ws-northwind/content/nw-1',
    });
    const unpublish = await screen.findByRole('button', { name: 'Unpublish' });
    await waitFor(() => expect(unpublish).not.toHaveAttribute('aria-disabled'));
    await user.click(unpublish);
    const undo = await screen.findByRole('button', { name: 'Undo' });

    // The next publish times out after committing: outcome unknown.
    scenarios.set({ timeoutAfterCommit: true });
    await user.click(await screen.findByRole('button', { name: 'Publish' }, { timeout: 2500 }));
    await screen.findByRole('region', { name: 'Outcome unknown' });
    const publishesBefore = operations.filter((o) => o === 'PublishContent').length;

    await user.click(undo);
    await new Promise((r) => setTimeout(r, 50));
    expect(operations.filter((o) => o === 'PublishContent')).toHaveLength(publishesBefore);
    expect(screen.getByRole('region', { name: 'Outcome unknown' })).toBeInTheDocument();
  });

  it('a replay whose recorded result is out of date shows the latest, not a success', async () => {
    const { user, panel, store } = await publishIntoUnknown();
    // Someone unpublishes after our (unseen) publish committed.
    store.content.get('nw-6')!.publicationStatus = 'DRAFT';

    await user.click(within(panel).getByRole('button', { name: 'Retry safely' }));

    expect(
      await screen.findByText('Server state has moved on; showing the latest'),
    ).toBeInTheDocument();
    await waitFor(() => expect(within(metadata()).getByText('Draft')).toBeInTheDocument());
    expect(screen.queryByText('Published', { selector: '[data-title]' })).not.toBeInTheDocument();
    expect(store.content.get('nw-6')!.publicationStatus).toBe('DRAFT');
    expect(screen.getByRole('button', { name: 'Publish' })).not.toHaveAttribute('aria-disabled');
  });
});
