import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';

function search(router: { state: { location: { search: string } } }) {
  return new URLSearchParams(router.state.location.search);
}

describe('URL-driven list state', () => {
  it('filters from the URL, keeps rows during refetch, and clears back to a clean URL', async () => {
    const { user, router } = renderWithProviders({
      route: '/w/ws-northwind?status=PUBLISHED&page=1',
      scenarios: { latencyMs: { 'ws-northwind': 150 } },
    });

    // Only published rows.
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Q4 Earnings Podcast').length).toBeGreaterThan(0);
    expect(screen.queryByText('Keynote 2026')).not.toBeInTheDocument();
    expect(screen.getByText('Showing 1–4 of 4')).toBeInTheDocument();

    // Change a discrete filter: pushed to the URL, page reset to 1.
    await user.click(screen.getByRole('combobox', { name: 'Type' }));
    await user.click(await screen.findByRole('option', { name: 'Video' }));

    const params = search(router);
    expect(params.get('type')).toBe('VIDEO');
    expect(params.get('status')).toBe('PUBLISHED');
    expect(params.get('page')).toBe('1');
    expect(router.state.historyAction).toBe('PUSH');

    // While the new page loads the old rows stay, dimmed and marked busy.
    const kept = screen.getAllByText('Q4 Earnings Podcast')[0]!;
    expect(kept.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByTestId('progress-bar')).toBeInTheDocument();

    await waitFor(() => expect(screen.queryByText('Q4 Earnings Podcast')).not.toBeInTheDocument());
    expect(screen.getAllByText('Spring Brand Film').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('progress-bar')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    const cleared = search(router);
    expect(cleared.get('type')).toBeNull();
    expect(cleared.get('status')).toBeNull();
    expect(cleared.get('page')).toBeNull();
    expect((await screen.findAllByText('Keynote 2026')).length).toBeGreaterThan(0);
  });

  it('drops unknown enum values and bad page numbers instead of sending them', async () => {
    const { operations } = renderWithProviders({
      route: '/w/ws-northwind?status=BOGUS&type=video&page=-2&pageSize=7',
    });
    expect((await screen.findAllByText('Keynote 2026')).length).toBeGreaterThan(0);
    expect(screen.getByText('Showing 1–8 of 8')).toBeInTheDocument();
    expect(operations).toContain('GetWorkspaceContent');
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it('debounces search into `q` with a history replace, and shows the filtered empty state', async () => {
    const { user, router } = renderWithProviders({ route: '/w/ws-northwind' });
    expect((await screen.findAllByText('Keynote 2026')).length).toBeGreaterThan(0);

    await user.type(screen.getByRole('searchbox', { name: 'Search content' }), 'keynote');
    // Not committed on every keystroke.
    expect(search(router).get('q')).toBeNull();
    await waitFor(() => expect(search(router).get('q')).toBe('keynote'));
    expect(router.state.historyAction).toBe('REPLACE');
    await waitFor(() => expect(screen.queryByText('Spring Brand Film')).not.toBeInTheDocument());
    expect(screen.getAllByText('Keynote 2026').length).toBeGreaterThan(0);

    await user.clear(screen.getByRole('searchbox', { name: 'Search content' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search content' }), 'zzz');
    expect(await screen.findByText('No results')).toBeInTheDocument();
    // Clearing from the empty state also resets the search box.
    const clearButtons = screen.getAllByRole('button', { name: 'Clear filters' });
    await user.click(clearButtons[clearButtons.length - 1]!);
    expect(search(router).get('q')).toBeNull();
    expect(screen.getByRole('searchbox', { name: 'Search content' })).toHaveValue('');
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);
  });

  it('reads pagination from the URL and opens rows', async () => {
    const { user, router } = renderWithProviders({ route: '/w/ws-northwind?pageSize=10' });
    expect(await screen.findByText('Showing 1–8 of 8')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Next/ })).toBeDisabled();
    expect(search(router).get('page')).toBeNull();
    // Rows (role=button) open the detail page.
    await user.click(screen.getAllByRole('button', { name: /Keynote 2026/ })[0]!);
    expect(router.state.location.pathname).toBe('/w/ws-northwind/content/nw-3');
  });
});
