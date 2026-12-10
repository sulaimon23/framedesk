import { screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';

describe('AppShell mobile navigation', () => {
  it('stays open for in-sheet controls and closes after choosing a workspace', async () => {
    const { user, router } = renderWithProviders({ route: '/w/ws-northwind' });
    expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Open navigation' }));
    const sheet = await screen.findByRole('dialog', { name: 'Navigation' });

    // The sidebar is rendered in the aside and in the sheet: no duplicate ids.
    const ids = Array.from(document.querySelectorAll('[id]'), (el) => el.id);
    expect(ids.length).toBe(new Set(ids).size);

    // Changing the simulated role is not navigation: the sheet stays open.
    await user.click(within(sheet).getByRole('radio', { name: 'Editor' }));
    await waitFor(() => expect(within(sheet).getByRole('radio', { name: 'Editor' })).toBeChecked());
    expect(screen.getByRole('dialog', { name: 'Navigation' })).toBeInTheDocument();

    await user.click(within(sheet).getByRole('button', { name: /Studio Loft/ }));
    expect(router.state.location.pathname).toBe('/w/ws-studio');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Navigation' })).not.toBeInTheDocument(),
    );
  });
});
