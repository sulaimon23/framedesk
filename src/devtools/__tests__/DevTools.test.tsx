import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';

async function appReady() {
  expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);
}

describe('Developer tools', () => {
  it('open from the account menu, toggle with the shortcut, and drive the scenario flags', async () => {
    const { user, scenarios } = renderWithProviders({ route: '/w/ws-northwind' });
    await appReady();

    expect(screen.queryByRole('button', { name: 'Developer tools' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Account menu' }));
    await user.click(await screen.findByRole('menuitem', { name: /Developer tools/ }));
    const panel = await screen.findByRole('dialog', {
      name: 'Developer tools — failure scenarios',
    });
    expect(panel).toHaveTextContent('Scenario A — Workspace switching');
    await user.click(screen.getByRole('switch', { name: 'Reject next publish' }));
    expect(scenarios.get().rejectNextPublish).toBe(true);

    // Ctrl+Shift+D toggles it closed and open again (Cmd on macOS).
    await user.keyboard('{Control>}{Shift>}d{/Shift}{/Control}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.keyboard('{Meta>}{Shift>}d{/Shift}{/Meta}');
    expect(
      await screen.findByRole('dialog', { name: 'Developer tools — failure scenarios' }),
    ).toBeInTheDocument();
  });

  it('open on load with ?devtools=1', async () => {
    renderWithProviders({ route: '/w/ws-northwind?devtools=1' });
    expect(
      await screen.findByRole('dialog', { name: 'Developer tools — failure scenarios' }),
    ).toBeInTheDocument();
  });
});
