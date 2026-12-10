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

  it('does not fire when disabled', async () => {
    const onChange = vi.fn();
    render(<RoleSwitcher role="OWNER" onChange={onChange} disabled />);
    await userEvent.click(screen.getByRole('radio', { name: 'Viewer' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
