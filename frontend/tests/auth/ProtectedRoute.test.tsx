import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../../src/auth/AuthProvider';
import { AdminRoute, ProtectedRoute } from '../../src/auth/ProtectedRoute';
import type { User } from '../../src/types/api';

const user: User = {
  id: 7,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  role: 'user',
};

function LoginDestination() {
  const location = useLocation();
  const state = location.state as { from?: { pathname?: string } } | null;

  return <p>Return path: {state?.from?.pathname ?? 'none'}</p>;
}

afterEach(() => {
  localStorage.clear();
});

describe('route guards', () => {
  it('redirects unauthenticated visitors to login and remembers the requested path', () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/events?category=concert']}>
          <Routes>
            <Route path="/login" element={<LoginDestination />} />
            <Route
              path="/events"
              element={<ProtectedRoute><h1>Events</h1></ProtectedRoute>}
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByText('Return path: /events')).toBeInTheDocument();
  });

  it('shows a Forbidden page when a regular user visits an admin route', () => {
    localStorage.setItem('token', 'user-token');
    localStorage.setItem('user', JSON.stringify(user));

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route
              path="/admin"
              element={<AdminRoute><h1>Admin console</h1></AdminRoute>}
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByRole('heading', { name: /forbidden/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Admin console' })).not.toBeInTheDocument();
  });
});
