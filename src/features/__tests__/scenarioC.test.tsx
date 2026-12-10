import { screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';

function metadata() {
  return screen.getByText('Publication').closest('dl')!;
}

async function publishIntoUnknown() {
  const ctx = renderWithProviders({
    route: '/w/ws-northwind/content/nw-6',
    scenarios: { timeoutAfterCommit: true },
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
