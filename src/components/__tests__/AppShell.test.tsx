import { screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders, switchRole, switchWorkspace } from '@/test/renderWithProviders';

describe('AppShell', () => {
  it('mobile sheet: no duplicate ids, stays open for non-navigating clicks, closes on workspace navigation', async () => {
    const { user, router } = renderWithProviders({ route: '/w/ws-northwind' });
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Open navigation' }));
    const sheet = await screen.findByRole('dialog', { name: 'Navigation' });

    // The sidebar is rendered in the aside and in the sheet: no duplicate ids.
    const ids = Array.from(document.querySelectorAll('[id]'), (el) => el.id);
    expect(ids.length).toBe(new Set(ids).size);

    // An inert "Coming soon" entry is not navigation: the sheet stays open.
    const analytics = within(sheet).getByRole('button', { name: /Analytics/ });
    expect(analytics).toHaveAttribute('aria-disabled', 'true');
    await user.click(analytics);
    expect(router.state.location.pathname).toBe('/w/ws-northwind');
    expect(screen.getByRole('dialog', { name: 'Navigation' })).toBeInTheDocument();

    // Picking a role is not navigation: the sheet stays open.
    await switchRole(user, 'Editor');
    expect(router.state.location.pathname).toBe('/w/ws-northwind');
    expect(screen.getByRole('dialog', { name: 'Navigation' })).toBeInTheDocument();

    await switchWorkspace(user, 'Studio Loft');
    expect(router.state.location.pathname).toBe('/w/ws-studio');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Navigation' })).not.toBeInTheDocument(),
    );
  });

  it('keeps role switching and developer tooling out of the sidebar', async () => {
    renderWithProviders({ route: '/w/ws-northwind' });
    const sidebar = await screen.findByRole('complementary', { name: 'Sidebar' });
    await within(sidebar).findByRole('link', { name: 'Content' });
    expect(within(sidebar).queryByRole('radio')).not.toBeInTheDocument();
    expect(within(sidebar).queryByText(/role/i)).not.toBeInTheDocument();
    expect(within(sidebar).queryByText(/simulat|developer/i)).not.toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: 'Content' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('the account menu lives in the sidebar footer, with no desktop header', async () => {
    const { user, store } = renderWithProviders({ route: '/w/ws-northwind' });
    const sidebar = await screen.findByRole('complementary', { name: 'Sidebar' });
    const trigger = await within(sidebar).findByRole('button', { name: 'Account menu' });
    expect(trigger).toHaveTextContent('taiwo@framedesk.app');
    // The only banner is the mobile header (hidden from md up).
    expect(screen.getByRole('banner')).toHaveClass('md:hidden');

    // "Switch role" is enabled once the workspace's role has loaded.
    await user.click(trigger);
    await waitFor(() =>
      expect(screen.getByRole('menuitem', { name: /Switch role/ })).not.toHaveAttribute(
        'aria-disabled',
      ),
    );
    await user.keyboard('{Escape}');

    await switchRole(user, 'Viewer');
    await waitFor(() => expect(store.roles.get('ws-northwind')).toBe('VIEWER'));
    expect(store.roles.get('ws-studio')).toBe('OWNER');
  });
});
