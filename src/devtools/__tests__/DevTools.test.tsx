import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';

async function appReady() {
  expect((await screen.findAllByText('Spring Brand Film')).length).toBeGreaterThan(0);
}

describe('Developer tools', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('are not rendered when disabled (production build without the flag)', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_ENABLE_DEVTOOLS', '');
    const { user } = renderWithProviders({ route: '/w/ws-northwind?devtools=1' });
    await appReady();

    await user.click(await screen.findByRole('button', { name: 'Account menu' }));
    await screen.findByRole('menuitem', { name: 'Sign out' });
    expect(screen.queryByRole('menuitem', { name: /Developer tools/ })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Developer tools' })).not.toBeInTheDocument();
    await user.keyboard('{Control>}{Shift>}d{/Shift}{/Control}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(/Scenario A/)).not.toBeInTheDocument();
  });

  it('are available with VITE_ENABLE_DEVTOOLS=true: account menu item, shortcut, panel drives the flags', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_ENABLE_DEVTOOLS', 'true');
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

  it('open on load with ?devtools=1 in the dev server', async () => {
    vi.stubEnv('DEV', true);
    renderWithProviders({ route: '/w/ws-northwind?devtools=1' });
    expect(
      await screen.findByRole('dialog', { name: 'Developer tools — failure scenarios' }),
    ).toBeInTheDocument();
  });
});
