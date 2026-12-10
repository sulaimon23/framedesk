import { screen, waitFor, within } from '@testing-library/react';
import { MAX_PAGE, parseContentQueryParams } from '@/features/content/useContentQueryParams';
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

  it('reads pagination from the URL and opens rows with a mouse click', async () => {
    const { user, router } = renderWithProviders({ route: '/w/ws-northwind?pageSize=10' });
    expect(await screen.findByText('Showing 1–8 of 8')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Next/ })).toBeDisabled();
    expect(search(router).get('page')).toBeNull();
    // A click anywhere on the row (here: the Type cell) opens the detail page.
    const row = screen.getByRole('link', { name: 'Keynote 2026' }).closest('tr')!;
    await user.click(within(row).getByText('Video'));
    expect(router.state.location.pathname).toBe('/w/ws-northwind/content/nw-3');
  });

  it('opens rows from the keyboard through the title link, then focuses the new page heading', async () => {
    const { user, router } = renderWithProviders({ route: '/w/ws-northwind' });
    const link = await screen.findByRole('link', { name: 'Keynote 2026' });
    expect(link).toHaveAttribute('href', '/w/ws-northwind/content/nw-3');
    // Initial load: focus is left alone.
    expect(screen.getByRole('heading', { level: 1, name: 'Content' })).not.toHaveFocus();
    // Rows are not tab stops; the link is.
    expect(link.closest('tr')).not.toHaveAttribute('tabindex');

    link.focus();
    await user.keyboard('{Enter}');
    expect(router.state.location.pathname).toBe('/w/ws-northwind/content/nw-3');
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Keynote 2026' })).toHaveFocus(),
    );
  });

  it('keeps focus in the filters when only search params change', async () => {
    const { user } = renderWithProviders({ route: '/w/ws-northwind' });
    expect((await screen.findAllByText('Keynote 2026')).length).toBeGreaterThan(0);
    const box = screen.getByRole('searchbox', { name: 'Search content' });
    await user.type(box, 'key');
    await waitFor(() => expect(screen.queryByText('Spring Brand Film')).not.toBeInTheDocument());
    expect(box).toHaveFocus();
  });
});

describe('Page bounds', () => {
  it('clamps absurd page numbers before they reach the API', () => {
    expect(parseContentQueryParams(new URLSearchParams('page=999999999999')).page).toBe(MAX_PAGE);
    expect(parseContentQueryParams(new URLSearchParams(`page=1${'0'.repeat(400)}`)).page).toBe(1);
    expect(parseContentQueryParams(new URLSearchParams('pageSize=500')).pageSize).toBe(10);
  });

  it('explains an out-of-range page and offers to go back to the first page', async () => {
    const { user, router } = renderWithProviders({ route: '/w/ws-northwind?page=5' });
    expect(await screen.findByText('This page is out of range')).toBeInTheDocument();
    expect(screen.queryByText('No content yet')).not.toBeInTheDocument();
    expect(screen.getByText('Showing 0 of 8')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Go to first page' }));
    expect(search(router).get('page')).toBe('1');
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);
    expect(screen.getByText('Showing 1–8 of 8')).toBeInTheDocument();
  });
});

describe('List refresh failures', () => {
  it('keeps the previous rows dimmed under a banner when a new filter fails to load', async () => {
    const { user, scenarios } = renderWithProviders({ route: '/w/ws-northwind?status=PUBLISHED' });
    expect((await screen.findAllByText('Q4 Earnings Podcast')).length).toBeGreaterThan(0);

    scenarios.set({ failWorkspaceContent: true });
    await user.click(screen.getByRole('combobox', { name: 'Type' }));
    await user.click(await screen.findByRole('option', { name: 'Video' }));

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent("Couldn't refresh the list. Showing the previous results.");
    const kept = screen.getAllByText('Q4 Earnings Podcast')[0]!;
    expect(kept.closest('[data-stale]')).toHaveClass('opacity-60');

    scenarios.set({ failWorkspaceContent: false });
    await user.click(within(banner).getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(screen.queryByText('Q4 Earnings Podcast')).not.toBeInTheDocument());
    expect(screen.getAllByText('Spring Brand Film').length).toBeGreaterThan(0);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(document.querySelector('[data-stale]')).toBeNull();
  });

  it('shows the error state, not "No results", when the previous result was empty', async () => {
    const { user, scenarios } = renderWithProviders({ route: '/w/ws-northwind?q=zzz' });
    expect(await screen.findByText('No results')).toBeInTheDocument();

    scenarios.set({ failWorkspaceContent: true });
    await user.click(screen.getByRole('combobox', { name: 'Type' }));
    await user.click(await screen.findByRole('option', { name: 'Video' }));

    expect(await screen.findByText("Couldn't load content")).toBeInTheDocument();
    expect(screen.queryByText('No results')).not.toBeInTheDocument();
  });
});
