import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RoleSwitcher } from '../RoleSwitcher';

describe('RoleSwitcher', () => {
  it('is a labelled radiogroup with the current role checked', () => {
    render(<RoleSwitcher role="EDITOR" onChange={() => undefined} />);
    expect(screen.getByRole('radiogroup', { name: 'Simulated role' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Editor' })).toBeChecked();
  });

  it('arrow keys move selection and call onChange', async () => {
    const onChange = vi.fn();
    render(<RoleSwitcher role="OWNER" onChange={onChange} />);
    screen.getByRole('radio', { name: 'Owner' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('EDITOR');
    expect(screen.getByRole('radio', { name: 'Editor' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith('VIEWER');
  });

  it('while pending: keeps focus, marks aria-disabled, ignores clicks and arrows', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<RoleSwitcher role="OWNER" onChange={onChange} />);
    const owner = screen.getByRole('radio', { name: 'Owner' });
    owner.focus();

    rerender(<RoleSwitcher role="OWNER" onChange={onChange} pending />);
    expect(owner).toHaveFocus();
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).not.toBeDisabled();
      expect(radio).toHaveAttribute('aria-disabled', 'true');
    }
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.click(screen.getByRole('radio', { name: 'Viewer' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'Owner' })).toBeChecked();
  });

  it('gives each instance its own label id', () => {
    render(
      <>
        <RoleSwitcher role="OWNER" onChange={() => undefined} />
        <RoleSwitcher role="OWNER" onChange={() => undefined} />
      </>,
    );
    const groups = screen.getAllByRole('radiogroup', { name: 'Simulated role' });
    expect(groups).toHaveLength(2);
    expect(groups[0]!.getAttribute('aria-labelledby')).not.toBe(
      groups[1]!.getAttribute('aria-labelledby'),
    );
  });

  it('does not fire when disabled', async () => {
    const onChange = vi.fn();
    render(<RoleSwitcher role="OWNER" onChange={onChange} disabled />);
    await userEvent.click(screen.getByRole('radio', { name: 'Viewer' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
