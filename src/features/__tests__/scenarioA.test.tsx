import { screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';

// Every Northwind title from the seed; none may ever render while Studio is selected.
const NORTHWIND_TITLES = [
  'Spring Brand Film',
  'Q4 Earnings Podcast',
  'Keynote 2026',
  'Product Launch Article',
  'Behind the Scenes Reel',
  'Team Offsite Photos',
  'Customer Story: Acme',
  'Weekly Audio Digest',
];

function expectNoNorthwindTitles() {
  for (const title of NORTHWIND_TITLES) {
    expect(screen.queryByText(title)).not.toBeInTheDocument();
  }
}

describe('Scenario A: slow workspace response after switching', () => {
  it('never shows Northwind rows under Studio, even when Northwind answers late', async () => {
    const { user, router } = renderWithProviders({
      route: '/w/ws-northwind',
      scenarios: { latencyMs: { 'ws-northwind': 800 } },
    });

    // Switch as soon as the sidebar is usable; Northwind content is still in flight.
    const nav = await screen.findByRole('navigation', { name: 'Workspaces' });
    expect(screen.getByTestId('table-skeleton')).toBeInTheDocument();
    await user.click(within(nav).getByRole('button', { name: /Studio Loft/ }));

    expect(router.state.location.pathname).toBe('/w/ws-studio');
    expect((await screen.findAllByText('Studio Tour 360')).length).toBeGreaterThan(0);
    expectNoNorthwindTitles();

    // Wait past Northwind's latency: its response must not leak in.
    await new Promise((r) => setTimeout(r, 1000));
    expectNoNorthwindTitles();
    expect(screen.getAllByText('Studio Tour 360').length).toBeGreaterThan(0);
  });

  it('does not keep Northwind rows on screen (as stale previousData) while Studio loads', async () => {
    const { user } = renderWithProviders({
      route: '/w/ws-northwind',
      scenarios: { latencyMs: { 'ws-studio': 300 } },
    });
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);

    const nav = screen.getByRole('navigation', { name: 'Workspaces' });
    await user.click(within(nav).getByRole('button', { name: /Studio Loft/ }));

    // Studio is still loading: a skeleton, not Northwind's rows dimmed.
    expect(screen.getByTestId('table-skeleton')).toBeInTheDocument();
    expectNoNorthwindTitles();
    expect((await screen.findAllByText('Studio Tour 360')).length).toBeGreaterThan(0);
    expectNoNorthwindTitles();
  });

  it('keeps showing Northwind rows when switching back (cache keyed by workspace)', async () => {
    const { user } = renderWithProviders({ route: '/w/ws-northwind' });
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);
    const nav = screen.getByRole('navigation', { name: 'Workspaces' });
    await user.click(within(nav).getByRole('button', { name: /Studio Loft/ }));
    expect((await screen.findAllByText('Studio Tour 360')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Spring Brand Film')).not.toBeInTheDocument();
    await user.click(within(nav).getByRole('button', { name: /Northwind Media/ }));
    await waitFor(() => expect(screen.queryByText('Studio Tour 360')).not.toBeInTheDocument());
    expect(screen.getAllByText('Spring Brand Film').length).toBeGreaterThan(0);
  });
});
