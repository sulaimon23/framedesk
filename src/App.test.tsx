import { render, screen } from '@testing-library/react';
import App from './App';

describe('App', () => {
  it('renders FrameDesk', () => {
    render(<App />);
    expect(screen.getByText('FrameDesk')).toBeInTheDocument();
  });
});
