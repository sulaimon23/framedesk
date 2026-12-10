import { render, screen, waitFor } from '@testing-library/react';
import App from './App';

describe('App', () => {
  it('boots with the browser client and lands on the first workspace', async () => {
    render(<App />);
    const northwind = await screen.findByRole(
      'button',
      { name: /Northwind Media/ },
      { timeout: 3000 },
    );
    await waitFor(() => expect(northwind).toHaveAttribute('aria-current', 'page'));
    expect(window.location.pathname).toBe('/w/ws-northwind');
  });
});
