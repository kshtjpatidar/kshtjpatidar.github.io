import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from './auth/AuthProvider';
import App from './App';

describe('Stagepass placeholder', () => {
  it('renders the event discovery page and its events link', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <App />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByRole('heading', { level: 1, name: /your next live moment starts here/i }))
      .toBeInTheDocument();
    expect(screen.getByRole('link', { name: /explore events/i }))
      .toHaveAttribute('href', '#events');
  });
});
