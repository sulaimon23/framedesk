import { screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';

describe('Edit metadata', () => {
  it('surfaces a CONFLICT inline, keeps the dialog open, and "Reload latest" re-seeds the form', async () => {
    const { user, store } = renderWithProviders({ route: '/w/ws-northwind/content/nw-6' });
    await user.click(await screen.findByRole('button', { name: 'Edit' }));

    const dialog = await screen.findByRole('dialog', { name: 'Edit details' });
    const title = within(dialog).getByLabelText('Title');
    expect(title).toHaveValue('Team Offsite Photos');
    await user.clear(title);
    await user.type(title, 'My title');

    // Someone else edits the item behind the UI's back.
    const item = store.content.get('nw-6')!;
    item.title = 'Renamed elsewhere';
    item.updatedAt = store.clock.next();
    const writes = store.writeCount;

    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('This item was changed elsewhere');
    expect(screen.getByRole('dialog', { name: 'Edit details' })).toBeInTheDocument();
    expect(store.writeCount).toBe(writes);
    expect(item.title).toBe('Renamed elsewhere');

    await user.click(within(alert).getByRole('button', { name: 'Reload latest' }));
    await waitFor(() => expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument());
    expect(within(dialog).getByLabelText('Title')).toHaveValue('Renamed elsewhere');
    // The page behind the (modal, so aria-hidden) dialog shows the latest version too.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Renamed elsewhere', hidden: true }),
    ).toBeInTheDocument();

    // Saving against the reloaded version succeeds; the page updates via normalization.
    await user.clear(within(dialog).getByLabelText('Title'));
    await user.type(within(dialog).getByLabelText('Title'), 'Final title');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Edit details' })).not.toBeInTheDocument(),
    );
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Final title' })).toBeInTheDocument();
    expect(store.content.get('nw-6')!.title).toBe('Final title');
  });

  it('requires a title', async () => {
    const { user, operations } = renderWithProviders({ route: '/w/ws-northwind/content/nw-6' });
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit details' });
    await user.clear(within(dialog).getByLabelText('Title'));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByText('Title is required.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');
    expect(operations).not.toContain('UpdateContentMetadata');
  });

  it('on FORBIDDEN: toast, close, and re-gate the Edit button', async () => {
    const { user, store } = renderWithProviders({ route: '/w/ws-northwind/content/nw-6' });
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit details' });

    store.roles.set('ws-northwind', 'VIEWER');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText(
        'You no longer have permission to do this. Your access may have changed.',
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Edit details' })).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument(),
    );
  });
});

describe('Partial responses and isolation', () => {
  it('renders the item when only the thumbnail failed, with an inline notice', async () => {
    renderWithProviders({
      route: '/w/ws-northwind/content/nw-1',
      scenarios: { partialThumbnail: true },
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Spring Brand Film' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Some details couldn't be loaded/)).toBeInTheDocument();
    expect(
      screen.getByText('Thirty second brand film for the spring campaign.'),
    ).toBeInTheDocument();
  });

  it('renders list rows with placeholder thumbnails when thumbnails fail', async () => {
    renderWithProviders({ route: '/w/ws-northwind', scenarios: { partialThumbnail: true } });
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText("Couldn't refresh the list")).not.toBeInTheDocument();
  });

  it('treats an id from another workspace as not found', async () => {
    renderWithProviders({ route: '/w/ws-studio/content/nw-1' });
    expect(await screen.findByText('Content not found in this workspace')).toBeInTheDocument();
    expect(screen.queryByText('Spring Brand Film')).not.toBeInTheDocument();
  });

  it('shows "Workspace not found" for an unknown workspace id', async () => {
    renderWithProviders({ route: '/w/ws-nope' });
    expect(await screen.findByText('Workspace not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Northwind Media' })).toHaveAttribute(
      'href',
      '/w/ws-northwind',
    );
  });

  it('shows an error state with retry when the list fails with nothing to keep', async () => {
    const { user, scenarios } = renderWithProviders({
      route: '/w/ws-northwind',
      scenarios: { failWorkspaceContent: true },
    });
    expect(await screen.findByText("Couldn't load content")).toBeInTheDocument();
    scenarios.set({ failWorkspaceContent: false });
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);
  });
});
