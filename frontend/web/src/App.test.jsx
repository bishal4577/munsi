import { render, screen } from '@testing-library/react';
import App from './App';

describe('App', () => {
  it('renders the Munsi application title', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /munsi/i })).toBeInTheDocument();
  });
});
