import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { openRoleMenu, pickRole } from '@/test/renderWithProviders';
import { AccountMenu, type Role } from '../AccountMenu';

const USER = { name: 'Sulaimon Taiwo', email: 'taiwo@framedesk.app', initials: 'ST' };

function renderMenu(props: { role: Role | null; pending?: boolean }) {
  const onRoleChange = vi.fn();
  const onSignOut = vi.fn();
  render(<AccountMenu user={USER} onRoleChange={onRoleChange} onSignOut={onSignOut} {...props} />);
  return { onRoleChange, onSignOut, user: userEvent.setup() };
}

describe('AccountMenu', () => {
  it('shows the user and reflects the current role in the radio group', async () => {
    const { user } = renderMenu({ role: 'EDITOR' });
    const trigger = screen.getByRole('button', { name: 'Account menu' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveTextContent('ST');
    expect(trigger).toHaveTextContent('Sulaimon Taiwo');
    expect(trigger).toHaveTextContent('taiwo@framedesk.app');
    const group = await openRoleMenu(user);
    expect(within(screen.getAllByRole('menu')[0]!).getByText('Sulaimon Taiwo')).toBeInTheDocument();
    expect(within(group).getByRole('menuitemradio', { name: 'Editor' })).toBeChecked();
    expect(within(group).getByRole('menuitemradio', { name: 'Owner' })).not.toBeChecked();
  });

  it('calls onRoleChange with the picked role, and not for the current one', async () => {
    const { user, onRoleChange } = renderMenu({ role: 'OWNER' });
    await pickRole(await openRoleMenu(user), 'Owner');
    expect(onRoleChange).not.toHaveBeenCalled();

    await pickRole(await openRoleMenu(user), 'Viewer');
    expect(onRoleChange).toHaveBeenCalledExactlyOnceWith('VIEWER');
    // Selecting closes the menu and returns focus to the trigger.
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Account menu' })).toHaveFocus();
  });

  it('is keyboard operable', async () => {
    const { user, onRoleChange } = renderMenu({ role: 'OWNER' });
    screen.getByRole('button', { name: 'Account menu' }).focus();
    await user.keyboard('{Enter}');
    // Opening from the keyboard focuses the first item.
    const switchRole = await screen.findByRole('menuitem', { name: /Switch role/ });
    await waitFor(() => expect(switchRole).toHaveFocus());
    await user.keyboard('{ArrowRight}');
    const group = await screen.findByRole('group', { name: 'Role in this workspace' });
    await waitFor(() =>
      expect(within(group).getByRole('menuitemradio', { name: 'Owner' })).toHaveFocus(),
    );
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onRoleChange).toHaveBeenCalledExactlyOnceWith('EDITOR');
  });

  it('while pending: busy, role items disabled, picks ignored', async () => {
    const { user, onRoleChange } = renderMenu({ role: 'OWNER', pending: true });
    expect(screen.getByRole('button', { name: 'Account menu' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    const group = await openRoleMenu(user);
    expect(screen.getByLabelText('Switching role')).toBeInTheDocument();
    for (const item of within(group).getAllByRole('menuitemradio')) {
      expect(item).toHaveAttribute('aria-disabled', 'true');
    }
    await pickRole(group, 'Viewer');
    expect(onRoleChange).not.toHaveBeenCalled();
  });

  it('disables "Switch role" until the role is known', async () => {
    const { user } = renderMenu({ role: null });
    await user.click(screen.getByRole('button', { name: 'Account menu' }));
    expect(await screen.findByRole('menuitem', { name: /Switch role/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('Sign out calls onSignOut', async () => {
    const { user, onSignOut } = renderMenu({ role: 'OWNER' });
    await user.click(screen.getByRole('button', { name: 'Account menu' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it('shows "Developer tools" only when the devTools prop is given', async () => {
    const onOpen = vi.fn();
    const user = userEvent.setup();
    const { unmount } = render(
      <AccountMenu user={USER} role="OWNER" onRoleChange={vi.fn()} devTools={{ onOpen }} />,
    );
    await user.click(screen.getByRole('button', { name: 'Account menu' }));
    await user.click(await screen.findByRole('menuitem', { name: /Developer tools/ }));
    expect(onOpen).toHaveBeenCalledOnce();
    unmount();

    render(<AccountMenu user={USER} role="OWNER" onRoleChange={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Account menu' }));
    await screen.findByRole('menuitem', { name: 'Sign out' });
    expect(screen.queryByRole('menuitem', { name: /Developer tools/ })).not.toBeInTheDocument();
  });
});
