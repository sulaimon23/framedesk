import { screen, waitFor, within } from '@testing-library/react';
import { createFaultLink } from '@/test/faultLink';
import { openRoleMenu, renderWithProviders, switchRole } from '@/test/renderWithProviders';

const FORBIDDEN_TEXT = 'You no longer have permission to do this. Your access may have changed.';

function metadata() {
  return screen.getByText('Publication').closest('dl')!;
}

describe('Scenario B: role changes while the page is open', () => {
  it('re-gates Publish in place when the role changes, without a remount', async () => {
    const { user, store } = renderWithProviders({ route: '/w/ws-northwind/content/nw-6' });

    const publish = await screen.findByRole('button', { name: 'Publish' });
    await waitFor(() => expect(publish).not.toHaveAttribute('aria-disabled'));
    const heading = screen.getByRole('heading', { level: 1, name: 'Team Offsite Photos' });

    // Server-side demotion, then the account menu's role switch syncs the client.
    store.roles.set('ws-northwind', 'EDITOR');
    await switchRole(user, 'Editor');

    await waitFor(() => expect(publish).toHaveAttribute('aria-disabled', 'true'));
    expect(publish).toHaveAccessibleDescription('Owners only');
    // Same DOM nodes: the page was not remounted.
    expect(screen.getByRole('button', { name: 'Publish' })).toBe(publish);
    expect(screen.getByRole('heading', { level: 1, name: 'Team Offsite Photos' })).toBe(heading);
    // Editors can still edit.
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();

    await switchRole(user, 'Viewer');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument(),
    );
  });

  it('says "Checking permissions…" (not "Owners only") while permissions load', async () => {
    const faults = createFaultLink();
    faults.delayNext('GetWorkspacePermissions', 300);
    renderWithProviders({ route: '/w/ws-northwind/content/nw-6', link: faults.link });

    const publish = await screen.findByRole('button', { name: 'Publish' });
    expect(publish).toHaveAttribute('aria-disabled', 'true');
    expect(publish).toHaveAccessibleDescription('Checking permissions…');
    await waitFor(() => expect(publish).not.toHaveAttribute('aria-disabled'));
  });

  it('treats a FORBIDDEN publish as an expected outcome: toast, no change, permissions refetched', async () => {
    const { user, store, operations } = renderWithProviders({
      route: '/w/ws-northwind/content/nw-6',
      scenarios: { rejectNextPublish: true },
    });

    const publish = await screen.findByRole('button', { name: 'Publish' });
    await waitFor(() => expect(publish).not.toHaveAttribute('aria-disabled'));
    const permissionFetchesBefore = operations.filter(
      (o) => o === 'GetWorkspacePermissions',
    ).length;

    await user.click(publish);

    expect(await screen.findByText(FORBIDDEN_TEXT)).toBeInTheDocument();
    expect(within(metadata()).getByText('Draft')).toBeInTheDocument();
    expect(within(metadata()).queryByText('Published')).not.toBeInTheDocument();
    expect(store.content.get('nw-6')!.publicationStatus).toBe('DRAFT');
    await waitFor(() =>
      expect(operations.filter((o) => o === 'GetWorkspacePermissions').length).toBeGreaterThan(
        permissionFetchesBefore,
      ),
    );
    // Still an owner on the server, so Publish becomes available again.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Publish' })).not.toHaveAttribute('aria-disabled'),
    );
  });

  it('re-gates after a FORBIDDEN caused by a demotion the UI never heard about', async () => {
    const { user, store, operations } = renderWithProviders({
      route: '/w/ws-northwind/content/nw-6',
    });
    const publish = await screen.findByRole('button', { name: 'Publish' });
    await waitFor(() => expect(publish).not.toHaveAttribute('aria-disabled'));
    // Let every mount-time (cache-and-network) permissions read finish first, so the
    // demotion below is genuinely unknown to the client.
    await new Promise((r) => setTimeout(r, 50));
    const opsBefore = operations.length;

    store.roles.set('ws-northwind', 'VIEWER');
    await user.click(publish);

    expect(await screen.findByText(FORBIDDEN_TEXT)).toBeInTheDocument();
    expect(operations.slice(opsBefore)[0]).toBe('PublishContent');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Publish' })).toHaveAccessibleDescription(
        'Owners only',
      ),
    );
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    // The account menu follows the refetched role too.
    const roles = await openRoleMenu(user);
    expect(within(roles).getByRole('menuitemradio', { name: 'Viewer' })).toBeChecked();
  });
});
