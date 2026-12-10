import { render, screen, waitFor, within } from '@testing-library/react';
import App from './App';

describe('App', () => {
  it('boots with the browser client and lands on the first workspace', async () => {
    render(<App />);
    const trigger = await screen.findByRole(
      'button',
      { name: 'Switch workspace' },
      { timeout: 3000 },
    );
    await waitFor(() => expect(trigger).toHaveTextContent('Northwind Media'));
    const sidebar = screen.getByRole('complementary', { name: 'Sidebar' });
    expect(within(sidebar).getByRole('button', { name: 'Account menu' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/w/ws-northwind');
  });
});
