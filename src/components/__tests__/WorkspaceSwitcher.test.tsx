import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WorkspaceSwitcher } from '../WorkspaceSwitcher';

const workspaces = [
  { id: 'a', name: 'Alpha', slug: 'a' },
  { id: 'b', name: 'Beta', slug: 'b' },
  { id: 'c', name: 'Gamma', slug: 'c' },
];

describe('WorkspaceSwitcher', () => {
  it('marks the active workspace as the current page', () => {
    render(<WorkspaceSwitcher workspaces={workspaces} activeId="b" onChange={() => undefined} />);
    expect(screen.getByRole('button', { name: /Beta/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: /Alpha/ })).not.toHaveAttribute('aria-current');
  });

  it('is a single Tab stop on the active item; arrows move focus; Enter switches', async () => {
    const onChange = vi.fn();
    render(
      <>
        <button type="button">before</button>
        <WorkspaceSwitcher workspaces={workspaces} activeId="b" onChange={onChange} />
        <button type="button">after</button>
      </>,
    );
    screen.getByRole('button', { name: 'before' }).focus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: /Beta/ })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'after' })).toHaveFocus();

    screen.getByRole('button', { name: /Beta/ }).focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('button', { name: /Gamma/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('button', { name: /Alpha/ })).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(screen.getByRole('button', { name: /Gamma/ })).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('c');
  });

  it('keeps the first item tabbable when no workspace is active', () => {
    render(<WorkspaceSwitcher workspaces={workspaces} activeId="" onChange={() => undefined} />);
    expect(screen.getByRole('button', { name: /Alpha/ })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', { name: /Beta/ })).toHaveAttribute('tabindex', '-1');
  });
});
