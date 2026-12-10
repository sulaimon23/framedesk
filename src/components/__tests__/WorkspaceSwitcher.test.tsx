import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WorkspaceSwitcher } from '../WorkspaceSwitcher';

const workspaces = [
  { id: 'a', name: 'Alpha', slug: 'a' },
  { id: 'b', name: 'Beta', slug: 'b' },
  { id: 'c', name: 'Gamma', slug: 'c' },
];

function renderSwitcher(activeId = 'b') {
  const onChange = vi.fn();
  render(<WorkspaceSwitcher workspaces={workspaces} activeId={activeId} onChange={onChange} />);
  return { onChange, user: userEvent.setup() };
}

describe('WorkspaceSwitcher', () => {
  it('the trigger shows the active workspace and announces a menu', () => {
    renderSwitcher();
    const trigger = screen.getByRole('button', { name: 'Switch workspace' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent('Beta');
    expect(trigger).toHaveTextContent('Workspace');
  });

  it('lists every workspace with the active one checked', async () => {
    const { user } = renderSwitcher();
    await user.click(screen.getByRole('button', { name: 'Switch workspace' }));
    expect(await screen.findByText('Workspaces')).toBeInTheDocument();
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(3);
    expect(screen.getByRole('menuitemradio', { name: 'Beta' })).toBeChecked();
    expect(screen.getByRole('menuitemradio', { name: 'Alpha' })).not.toBeChecked();
  });

  it('choosing another workspace calls onChange once', async () => {
    const { user, onChange } = renderSwitcher();
    await user.click(screen.getByRole('button', { name: 'Switch workspace' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Gamma' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('c');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  });

  it('choosing the active workspace does nothing', async () => {
    const { user, onChange } = renderSwitcher();
    await user.click(screen.getByRole('button', { name: 'Switch workspace' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Beta' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is keyboard operable', async () => {
    const { user, onChange } = renderSwitcher('a');
    screen.getByRole('button', { name: 'Switch workspace' }).focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('menu');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('renders a busy placeholder while loading', () => {
    render(<WorkspaceSwitcher workspaces={[]} activeId="" onChange={() => undefined} loading />);
    expect(screen.getByLabelText('Loading workspaces')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('button', { name: 'Switch workspace' })).not.toBeInTheDocument();
  });
});
